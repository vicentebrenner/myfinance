import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SessionContext } from '../../app/session';
import { fakeSession } from '../../app/test-utils';
import { TransactionForm } from './TransactionForm';

const upsert = vi.fn();
const update = vi.fn();
const categories = [
  { id: 'c1', name: 'Assinaturas', sort_order: 1, archived_at: null },
  { id: 'c2', name: 'Contas', sort_order: 2, archived_at: null },
  { id: 'c3', name: 'Mercado', sort_order: 3, archived_at: null },
  { id: 'c4', name: 'Lazer', sort_order: 4, archived_at: null },
  { id: 'old', name: 'Academia', sort_order: 5, archived_at: '2027-01-01T00:00:00Z' },
];
let recent: { category_id: string }[] = [];

/** Encadeia select/order/eq/limit e no fim resolve com os dados. */
function chain(data: () => unknown) {
  const builder: Record<string, unknown> = {};
  for (const name of ['select', 'order', 'eq', 'limit']) builder[name] = () => builder;
  builder.then = (resolve: (v: unknown) => void) => resolve({ data: data(), error: null });
  return builder;
}

vi.mock('../auth/client', () => ({
  loadSupabase: async () => ({
    from: (table: string) =>
      table === 'categories'
        ? chain(() => categories)
        : {
            ...chain(() => recent),
            upsert,
            update: (changes: unknown) => ({ eq: () => update(changes) }),
          },
  }),
}));

afterEach(() => {
  vi.clearAllMocks();
  recent = [];
});

function renderForm(props: Partial<Parameters<typeof TransactionForm>[0]> = {}) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const onDone = vi.fn();
  render(
    <QueryClientProvider client={client}>
      <SessionContext.Provider value={{ session: fakeSession, loading: false }}>
        <TransactionForm onDone={onDone} {...props} />
      </SessionContext.Provider>
    </QueryClientProvider>,
  );
  return { onDone };
}

function categoryNames() {
  const group = screen.getByRole('group', { name: 'Categoria' });
  return within(group)
    .getAllByRole('radio')
    .map((radio) => radio.closest('label')!.textContent);
}

describe('TransactionForm', () => {
  it('saves an expense once even with a double tap', async () => {
    upsert.mockResolvedValue({ error: null });
    const { onDone } = renderForm();
    fireEvent.change(screen.getByLabelText('Valor'), { target: { value: '12,50' } });
    fireEvent.click(await screen.findByRole('radio', { name: 'Mercado' }));
    const save = screen.getByRole('button', { name: 'Salvar' });
    fireEvent.click(save);
    fireEvent.click(save);
    await waitFor(() => expect(onDone).toHaveBeenCalled());
    expect(upsert).toHaveBeenCalledTimes(1);
    expect(upsert.mock.calls[0]![0]).toMatchObject({
      kind: 'expense',
      amount_cents: 1250,
      category_id: 'c3',
      description: null,
    });
    expect(upsert.mock.calls[0]![1]).toEqual({ onConflict: 'id', ignoreDuplicates: true });
  });

  it('retry after a network error reuses the same id', async () => {
    upsert
      .mockResolvedValueOnce({ error: { message: 'TypeError: Failed to fetch', code: '' } })
      .mockResolvedValueOnce({ error: null });
    const { onDone } = renderForm();
    fireEvent.click(screen.getByRole('radio', { name: 'Entrada' }));
    fireEvent.change(screen.getByLabelText('Valor'), { target: { value: '1.000' } });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Sem conexão. Tente de novo.');
    expect(screen.getByLabelText('Valor')).toHaveValue('1.000');
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));
    await waitFor(() => expect(onDone).toHaveBeenCalled());
    expect(upsert.mock.calls[1]![0].id).toBe(upsert.mock.calls[0]![0].id);
    expect(upsert.mock.calls[0]![0]).toMatchObject({ kind: 'income', category_id: null });
  });

  it('shows the field error and does not send', async () => {
    renderForm();
    await screen.findByRole('radio', { name: 'Mercado' });
    fireEvent.change(screen.getByLabelText('Valor'), { target: { value: '12,50' } });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));
    expect(await screen.findByText('Escolha uma categoria.')).toBeInTheDocument();
    expect(upsert).not.toHaveBeenCalled();
  });

  it('puts the 3 recent categories first and hides archived ones', async () => {
    recent = [{ category_id: 'c4' }, { category_id: 'c4' }, { category_id: 'c2' }];
    renderForm();
    await waitFor(() =>
      expect(categoryNames()).toEqual(['Lazer', 'Contas', 'Assinaturas', 'Mercado']),
    );
  });

  it('editing keeps an archived category selected and updates by id', async () => {
    update.mockResolvedValue({ error: null });
    const initial = {
      id: 't1',
      kind: 'expense' as const,
      amount_cents: 9990,
      category_id: 'old',
      occurred_on: '2026-12-05',
      description: 'mensalidade',
    };
    const { onDone } = renderForm({ initial });
    expect(await screen.findByRole('radio', { name: 'Academia' })).toBeChecked();
    expect(screen.getByLabelText('Valor')).toHaveValue('99,90');
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));
    await waitFor(() => expect(onDone).toHaveBeenCalled());
    expect(update).toHaveBeenCalledWith({
      kind: 'expense',
      amount_cents: 9990,
      category_id: 'old',
      occurred_on: '2026-12-05',
      description: 'mensalidade',
    });
    expect(upsert).not.toHaveBeenCalled();
  });
});
