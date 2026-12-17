import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SessionContext } from '../../app/session';
import { fakeSession } from '../../app/test-utils';
import { RecurringForm } from './RecurringForm';

const rpc = vi.fn();
const categories = [
  { id: 'c1', name: 'Contas', sort_order: 1, archived_at: null },
  { id: 'old', name: 'Academia', sort_order: 2, archived_at: '2027-01-01T00:00:00Z' },
];

function chain(data: () => unknown) {
  const builder: Record<string, unknown> = {};
  for (const name of ['select', 'order', 'eq', 'limit']) builder[name] = () => builder;
  builder.then = (resolve: (v: unknown) => void) => resolve({ data: data(), error: null });
  return builder;
}

vi.mock('../auth/client', () => ({
  loadSupabase: async () => ({ from: () => chain(() => categories), rpc }),
}));

afterEach(() => vi.clearAllMocks());

function renderForm(kind: 'expense' | 'income' = 'expense') {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const onDone = vi.fn();
  render(
    <QueryClientProvider client={client}>
      <SessionContext.Provider value={{ session: fakeSession, loading: false }}>
        <RecurringForm kind={kind} month="2027-01-01" onDone={onDone} />
      </SessionContext.Provider>
    </QueryClientProvider>,
  );
  return { onDone };
}

async function fillExpense() {
  fireEvent.change(screen.getByLabelText('Nome'), { target: { value: 'Internet' } });
  fireEvent.change(screen.getByLabelText('Valor'), { target: { value: '99,90' } });
  fireEvent.click(await screen.findByRole('radio', { name: 'Contas' }));
}

describe('RecurringForm', () => {
  it('creates once even with a double tap', async () => {
    rpc.mockResolvedValue({ error: null });
    const { onDone } = renderForm();
    await fillExpense();
    const save = screen.getByRole('button', { name: 'Salvar' });
    fireEvent.click(save);
    fireEvent.click(save);
    await waitFor(() => expect(onDone).toHaveBeenCalled());
    expect(rpc).toHaveBeenCalledTimes(1);
    expect(rpc.mock.calls[0]![0]).toBe('create_recurring_item');
    expect(rpc.mock.calls[0]![1]).toMatchObject({
      p_kind: 'expense',
      p_schedule: 'open_ended',
      p_name: 'Internet',
      p_category_id: 'c1',
      p_amount_cents: 9990,
      p_start_month: '2027-01-01',
    });
  });

  it('retry after a network error reuses the same id', async () => {
    rpc.mockResolvedValueOnce({ error: { message: 'TypeError: Failed to fetch', code: '' } });
    rpc.mockResolvedValueOnce({ error: null });
    const { onDone } = renderForm();
    await fillExpense();
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));
    expect(await screen.findByText('Sem conexão. Tente de novo.')).toBeTruthy();
    expect((screen.getByLabelText('Nome') as HTMLInputElement).value).toBe('Internet');
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));
    await waitFor(() => expect(onDone).toHaveBeenCalled());
    expect(rpc.mock.calls[1]![1].p_id).toBe(rpc.mock.calls[0]![1].p_id);
  });

  it('income has no categories and no installments', async () => {
    renderForm('income');
    expect(screen.getByRole('radio', { name: 'Sem fim' })).toBeTruthy();
    expect(screen.queryByRole('radio', { name: 'Parcelado' })).toBeNull();
    expect(screen.queryByRole('group', { name: 'Categoria' })).toBeNull();
  });

  it('hides archived categories', async () => {
    renderForm();
    await screen.findByRole('radio', { name: 'Contas' });
    expect(screen.queryByRole('radio', { name: 'Academia' })).toBeNull();
  });
});
