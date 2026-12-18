import { fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fakeSession, renderAt } from '../app/test-utils';
import { saveSimulation } from '../features/landing/simulation';

const rpc = vi.fn();
let categoriesError = false;
let onboardingDone = false;

/** Supabase falso: perfil, categorias (que podem falhar) e rpc. */
vi.mock('../features/auth/client', () => ({
  loadSupabase: async () => ({
    rpc,
    from: (table: string) => {
      const result =
        table === 'profiles'
          ? {
              data: { display_name: 'Ana', theme: 'light', onboarding_done: onboardingDone },
              error: null,
            }
          : categoriesError
            ? { data: null, error: { message: 'falhou' } }
            : {
                data: [{ id: 'c1', name: 'Contas', sort_order: 1, archived_at: null }],
                error: null,
              };
      const chain = {
        select: () => chain,
        update: () => chain,
        order: () => chain,
        eq: () => chain,
        single: async () => result,
        then: (resolve: (r: typeof result) => void) => resolve(result),
      };
      return chain;
    },
  }),
}));

afterEach(() => {
  vi.clearAllMocks();
  sessionStorage.clear();
  localStorage.removeItem('myfinance:simulation');
  categoriesError = false;
  onboardingDone = false;
});

const button = (name: string | RegExp) => screen.getByRole('button', { name });

describe('Onboarding', () => {
  it('only asks the amount of the chosen bills and saves everything at the end', async () => {
    rpc.mockResolvedValue({ error: null });
    renderAt('/primeiro-acesso', fakeSession);
    fireEvent.change(await screen.findByLabelText('Renda mensal'), { target: { value: '5000' } });
    fireEvent.click(button('Continuar'));
    expect(screen.queryByLabelText('Internet por mês')).toBeNull();
    fireEvent.click(button('Internet'));
    fireEvent.change(screen.getByLabelText('Internet por mês'), { target: { value: '100' } });
    fireEvent.click(button('Continuar'));
    fireEvent.click(button('Pular'));
    expect(await screen.findByRole('heading', { name: 'Tudo pronto!' })).toBeInTheDocument();
    expect(screen.getByText(/Devem sobrar/)).toHaveTextContent(/4\.900,00/);
    const created = rpc.mock.calls.filter(([name]) => name === 'create_recurring_item');
    expect(created.map(([, args]) => [args.p_kind, args.p_amount_cents])).toEqual([
      ['income', 500000],
      ['expense', 10000],
    ]);
  });

  it('asks the amount of a chosen bill before moving on', async () => {
    renderAt('/primeiro-acesso', fakeSession);
    fireEvent.click(await screen.findByRole('button', { name: 'Pular' }));
    fireEvent.click(button('Internet'));
    fireEvent.click(button('Continuar'));
    expect(screen.getByLabelText('Internet por mês')).toBeInvalid();
  });

  it('does not drop what was typed when the categories fail to load', async () => {
    categoriesError = true;
    rpc.mockResolvedValue({ error: null });
    renderAt('/primeiro-acesso', fakeSession);
    fireEvent.click(await screen.findByRole('button', { name: 'Pular' }));
    fireEvent.click(button('Internet'));
    fireEvent.change(screen.getByLabelText('Internet por mês'), { target: { value: '99,90' } });
    fireEvent.click(button('Continuar'));
    fireEvent.click(button('Pular'));
    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(rpc).not.toHaveBeenCalled();
    fireEvent.click(button('Voltar'));
    expect(screen.getByLabelText('Internet por mês')).toHaveValue('99,90');
  });

  it('a retry after a failure and a reload reuses the ids and saves the corrected value', async () => {
    rpc
      .mockResolvedValueOnce({ error: { message: 'TypeError: Failed to fetch', code: '' } })
      .mockResolvedValue({ error: null });
    const first = renderAt('/primeiro-acesso', fakeSession);
    fireEvent.change(await screen.findByLabelText('Renda mensal'), { target: { value: '5000' } });
    fireEvent.click(button('Continuar'));
    fireEvent.click(button('Pular'));
    fireEvent.click(button('Pular'));
    await screen.findByRole('alert');
    first.unmount();
    renderAt('/primeiro-acesso', fakeSession);
    fireEvent.click(await screen.findByRole('button', { name: 'Voltar' }));
    fireEvent.click(button('Voltar'));
    fireEvent.change(screen.getByLabelText('Renda mensal'), { target: { value: '5200' } });
    fireEvent.click(button('Continuar'));
    fireEvent.click(button('Pular'));
    fireEvent.click(button('Pular'));
    await screen.findByRole('heading', { name: 'Tudo pronto!' });
    const creates = rpc.mock.calls.filter(([name]) => name === 'create_recurring_item');
    expect(creates).toHaveLength(2);
    expect(creates[1]![1].p_id).toBe(creates[0]![1].p_id);
    const amount = rpc.mock.calls.find(([name]) => name === 'set_recurring_amount');
    expect(amount?.[1]).toMatchObject({ p_amount_cents: 520000, p_scope: 'from_now' });
  });

  it('starts with the numbers of the landing page simulator', async () => {
    saveSimulation({ income: 400000, fixed: 150000, groceries: 80000 });
    renderAt('/primeiro-acesso', fakeSession);
    expect(await screen.findByLabelText('Renda mensal')).toHaveValue('4.000,00');
    expect(screen.getAllByText(/1\.700,00/).length).toBeGreaterThan(0);
  });

  it('goes to the home page when the first access was already done', async () => {
    onboardingDone = true;
    renderAt('/primeiro-acesso', fakeSession);
    await waitFor(() => expect(window.location.pathname).toBe('/myfinance/inicio'));
  });
});
