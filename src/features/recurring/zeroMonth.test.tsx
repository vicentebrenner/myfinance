import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SessionContext } from '../../app/session';
import { fakeSession } from '../../app/test-utils';
import type { RecurringStatusRow } from './api';
import { EditRecurringForm } from './EditRecurringForm';
import { MarkPaidForm } from './MarkPaidForm';

const rpc = vi.fn();
const update = vi.fn();

function chain(data: () => unknown) {
  const builder: Record<string, unknown> = {};
  for (const name of ['select', 'order', 'eq', 'limit']) builder[name] = () => builder;
  builder.then = (resolve: (v: unknown) => void) => resolve({ data: data(), error: null });
  return builder;
}

vi.mock('../auth/client', () => ({
  loadSupabase: async () => ({
    from: () => ({
      ...chain(() => [{ id: 'c1', name: 'Educação', sort_order: 1, archived_at: null }]),
      update: (changes: unknown) => ({ eq: () => update(changes) }),
    }),
    rpc,
  }),
}));

afterEach(() => vi.clearAllMocks());

// Faculdade com "só este mês" R$ 0 (férias).
const row = {
  id: 'i1',
  kind: 'expense',
  schedule: 'open_ended',
  name: 'Faculdade',
  category_id: 'c1',
  due_day: 10,
  start_month: '2027-01-01',
  end_month: null,
  installments_total: null,
  amount_cents: 0,
  due_on: '2027-07-10',
  installment_number: null,
  status: 'late',
  paid_on: null,
} as unknown as RecurringStatusRow;

function wrap(children: ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <SessionContext.Provider value={{ session: fakeSession, loading: false }}>
        {children}
      </SessionContext.Provider>
    </QueryClientProvider>,
  );
}

describe('a month set to R$ 0', () => {
  it('can be marked as paid without changing the value', async () => {
    rpc.mockResolvedValue({ error: null });
    const onDone = vi.fn();
    wrap(<MarkPaidForm row={row} month="2027-07-01" onDone={onDone} />);
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar' }));
    await waitFor(() => expect(onDone).toHaveBeenCalled());
    expect(rpc.mock.calls[0]![1]).not.toHaveProperty('p_amount_cents');
  });

  it('opens the edit form without a pending value change', async () => {
    update.mockResolvedValue({ error: null });
    const onDone = vi.fn();
    wrap(
      <EditRecurringForm
        row={row}
        month="2027-07-01"
        onDone={onDone}
        onEnd={vi.fn()}
        onDelete={vi.fn()}
      />,
    );
    expect(screen.queryByRole('group', { name: 'Mudar o valor' })).toBeNull();
    fireEvent.change(screen.getByLabelText('Nome'), { target: { value: 'Faculdade X' } });
    await screen.findByRole('radio', { name: 'Educação' });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));
    await waitFor(() => expect(onDone).toHaveBeenCalled());
    expect(rpc).not.toHaveBeenCalled();
  });
});
