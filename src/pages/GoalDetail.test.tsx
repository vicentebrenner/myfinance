import { fireEvent, screen } from '@testing-library/react';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { fakeSession, renderAt } from '../app/test-utils';

const goal = {
  id: 'g1',
  name: 'Viagem',
  target_cents: 100000,
  balance_cents: 35000,
  deadline_month: null,
  monthly_cents: null,
  saved_this_month: false,
  movement_count: 2,
  archived_at: null,
  created_at: '2027-01-01T00:00:00Z',
};
const rows: Record<string, unknown[]> = { goal_balances: [goal], savings_movements: [] };
function chain(table: string) {
  const builder: Record<string, unknown> = {};
  for (const name of ['select', 'order', 'eq']) builder[name] = () => builder;
  builder.then = (resolve: (v: unknown) => void) => resolve({ data: rows[table], error: null });
  return builder;
}
const rpc = vi.fn(async () => ({ data: null, error: null }));
vi.mock('../lib/supabase', () => ({ supabase: { rpc, from: chain, auth: {} } }));

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
    this.open = true;
  };
});

describe('GoalDetail', () => {
  it('asks before withdrawing the balance and closing', async () => {
    renderAt('/caixinhas/g1', fakeSession);
    fireEvent.click(await screen.findByRole('button', { name: /opções/i }));
    fireEvent.click(screen.getByRole('menuitem', { name: /Encerrar/ }));
    expect(screen.getByRole('dialog', { name: 'Encerrar caixinha' })).toBeVisible();
    expect(rpc).not.toHaveBeenCalledWith('close_goal', expect.anything());
    fireEvent.click(screen.getByRole('button', { name: 'Resgatar e encerrar' }));
    expect(rpc).not.toHaveBeenCalledWith('close_goal', expect.anything());
    fireEvent.click(screen.getByRole('button', { name: 'Sim, encerrar' }));
    await vi.waitFor(() => expect(rpc).toHaveBeenCalledWith('close_goal', { p_goal: 'g1' }));
  });

  it('says when the goal does not exist', async () => {
    renderAt('/caixinhas/outra', fakeSession);
    expect(await screen.findByText(/Caixinha não encontrada/)).toBeInTheDocument();
  });
});
