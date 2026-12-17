import { fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fakeSession, renderAt } from '../app/test-utils';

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
              data: { display_name: 'Ana', theme: 'system', onboarding_done: onboardingDone },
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
  categoriesError = false;
  onboardingDone = false;
});

describe('Onboarding', () => {
  it('does not skip typed fixed expenses when categories failed to load', async () => {
    categoriesError = true;
    rpc.mockResolvedValue({ error: null });
    renderAt('/primeiro-acesso', fakeSession);
    fireEvent.click(await screen.findByRole('button', { name: 'Pular' }));
    fireEvent.change(await screen.findByLabelText('Internet'), { target: { value: '99,90' } });
    fireEvent.click(screen.getByRole('button', { name: 'Continuar' }));
    expect(await screen.findByText(/Não deu para carregar as categorias/)).toBeTruthy();
    expect(screen.getByText('Passo 2 de 3')).toBeTruthy();
    expect(rpc).not.toHaveBeenCalled();
  });

  it('a retry with a corrected income saves the corrected value', async () => {
    rpc
      .mockResolvedValueOnce({ error: { message: 'TypeError: Failed to fetch', code: '' } })
      .mockResolvedValue({ error: null });
    renderAt('/primeiro-acesso', fakeSession);
    fireEvent.change(await screen.findByLabelText('Renda mensal'), { target: { value: '5000' } });
    fireEvent.click(screen.getByRole('button', { name: 'Continuar' }));
    await screen.findByRole('alert');
    fireEvent.change(screen.getByLabelText('Renda mensal'), { target: { value: '5200' } });
    fireEvent.click(screen.getByRole('button', { name: 'Continuar' }));
    await screen.findByText('Passo 2 de 3');
    const amount = rpc.mock.calls.find(([name]) => name === 'set_recurring_amount');
    expect(amount?.[1]).toMatchObject({ p_amount_cents: 520000, p_scope: 'from_now' });
    expect(amount?.[1].p_item).toBe(rpc.mock.calls[0]![1].p_id);
  });

  it('reuses the same income id after a reload', async () => {
    rpc.mockResolvedValue({ error: null });
    const first = renderAt('/primeiro-acesso', fakeSession);
    fireEvent.change(await screen.findByLabelText('Renda mensal'), { target: { value: '5000' } });
    fireEvent.click(screen.getByRole('button', { name: 'Continuar' }));
    await screen.findByText('Passo 2 de 3');
    first.unmount();
    renderAt('/primeiro-acesso', fakeSession);
    fireEvent.change(await screen.findByLabelText('Renda mensal'), { target: { value: '5000' } });
    fireEvent.click(screen.getByRole('button', { name: 'Continuar' }));
    await screen.findByText('Passo 2 de 3');
    const creates = rpc.mock.calls.filter(([name]) => name === 'create_recurring_item');
    expect(creates).toHaveLength(2);
    expect(creates[1]![1].p_id).toBe(creates[0]![1].p_id);
  });

  it('goes to the home page when the first access was already done', async () => {
    onboardingDone = true;
    renderAt('/primeiro-acesso', fakeSession);
    await waitFor(() => expect(window.location.pathname).toBe('/myfinance/inicio'));
  });
});
