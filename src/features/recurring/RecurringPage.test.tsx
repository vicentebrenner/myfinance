import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fakeSession, renderAt } from '../../app/test-utils';

const statusRow = {
  id: 'i1',
  kind: 'expense',
  schedule: 'open_ended',
  name: 'Aluguel',
  category_id: 'c1',
  due_day: 10,
  start_month: '2026-01-01',
  end_month: null,
  installments_total: null,
  amount_cents: 100000,
  due_on: '2026-12-10',
  installment_number: null,
  status: 'pending',
  paid_on: null,
};

// O jsdom não tem showModal: sem ele o <dialog> fica fechado e some das buscas por papel.
HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
  this.open = true;
};

let categoriesResult: Promise<unknown> = new Promise(() => {});
const rpc = vi.fn(async (name: string) =>
  name === 'recurring_status' ? { data: [statusRow], error: null } : { data: [], error: null },
);
const remove = vi.fn();

function chain(table: string) {
  const builder: Record<string, unknown> = {};
  for (const name of ['select', 'order', 'eq', 'limit']) builder[name] = () => builder;
  builder.single = async () => ({
    data: { display_name: 'Ana', theme: 'light', onboarding_done: true },
    error: null,
  });
  builder.delete = () => ({ eq: remove });
  builder.then = (resolve: (v: unknown) => void, reject: (e: unknown) => void) =>
    (table === 'categories' ? categoriesResult : Promise.resolve({ data: [], error: null })).then(
      resolve,
      reject,
    );
  return builder;
}
vi.mock('../../lib/supabase', () => ({
  supabase: { rpc, from: (table: string) => chain(table), auth: {} },
}));

afterEach(() => {
  vi.clearAllMocks();
  categoriesResult = new Promise(() => {});
});

describe('recurring page', () => {
  it('lists the items while the categories are still loading', async () => {
    renderAt('/fixos?mes=2026-12', fakeSession);
    expect(await screen.findByRole('button', { name: /^Aluguel/ })).toBeInTheDocument();
  });

  it('lists the items when the categories fail to load', async () => {
    categoriesResult = Promise.resolve({ data: null, error: { message: 'boom', code: 'X' } });
    renderAt('/fixos?mes=2026-12', fakeSession);
    expect(await screen.findByRole('button', { name: /^Aluguel/ })).toBeInTheDocument();
  });

  it('does not show the previous delete error when opening the confirmation again', async () => {
    categoriesResult = Promise.resolve({
      data: [{ id: 'c1', name: 'Contas', sort_order: 1, archived_at: null }],
      error: null,
    });
    remove.mockResolvedValue({ error: { message: 'TypeError: Failed to fetch', code: '' } });
    renderAt('/fixos?mes=2026-12', fakeSession);
    async function openDelete() {
      fireEvent.click(await screen.findByRole('button', { name: /^Aluguel/ }));
      fireEvent.click(await screen.findByRole('button', { name: 'Apagar' }));
      return screen.findByRole('dialog', { name: 'Apagar de todos os meses?' });
    }
    const dialog = await openDelete();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Apagar de todos os meses' }));
    expect(await within(dialog).findByText('Sem conexão. Tente de novo.')).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancelar' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    const again = await openDelete();
    expect(within(again).queryByText('Sem conexão. Tente de novo.')).toBeNull();
  });

  it('ends the item only once with a double tap', async () => {
    categoriesResult = Promise.resolve({ data: [], error: null });
    rpc.mockImplementation(async (name: string) =>
      name === 'recurring_status'
        ? { data: [statusRow], error: null }
        : name === 'end_recurring_item'
          ? new Promise(() => {})
          : { data: [], error: null },
    );
    renderAt('/fixos?mes=2026-12', fakeSession);
    fireEvent.click(await screen.findByRole('button', { name: /^Aluguel/ }));
    fireEvent.click(await screen.findByRole('button', { name: 'Encerrar' }));
    const dialog = await screen.findByRole('dialog', { name: 'Encerrar' });
    const submit = within(dialog).getByRole('button', { name: 'Encerrar' });
    fireEvent.click(submit);
    fireEvent.click(submit);
    await waitFor(() =>
      expect(rpc.mock.calls.filter(([name]) => name === 'end_recurring_item')).toHaveLength(1),
    );
  });
});
