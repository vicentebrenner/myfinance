import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SessionContext } from '../../app/session';
import { fakeSession } from '../../app/test-utils';
import type { BudgetRow } from './api';
import { BudgetForm } from './BudgetForm';

const rpc = vi.fn();
vi.mock('../auth/client', () => ({ loadSupabase: async () => ({ rpc }) }));
afterEach(() => vi.clearAllMocks());

const row = {
  category_id: 'c1',
  name: 'Mercado',
  sort_order: 1,
  budget_cents: null,
  spent_cents: 0,
  status: 'none',
} as BudgetRow;

function renderForm() {
  const client = new QueryClient();
  const onDone = vi.fn();
  render(
    <QueryClientProvider client={client}>
      <SessionContext.Provider value={{ session: fakeSession, loading: false }}>
        <BudgetForm row={row} month="2027-01-01" onDone={onDone} />
      </SessionContext.Provider>
    </QueryClientProvider>,
  );
  return { onDone };
}

describe('BudgetForm', () => {
  it('accepts zero and saves once even with a double tap', async () => {
    rpc.mockResolvedValue({ error: null });
    const { onDone } = renderForm();
    fireEvent.change(screen.getByLabelText('Limite do mês'), { target: { value: '0' } });
    const save = screen.getByRole('button', { name: 'Salvar' });
    fireEvent.click(save);
    fireEvent.click(save);
    await waitFor(() => expect(onDone).toHaveBeenCalled());
    expect(rpc).toHaveBeenCalledTimes(1);
    expect(rpc).toHaveBeenCalledWith('set_budget', {
      p_category_id: 'c1',
      p_month: '2027-01-01',
      p_amount_cents: 0,
    });
  });

  it('shows the amount message for an amount that is not money', async () => {
    renderForm();
    fireEvent.change(screen.getByLabelText('Limite do mês'), { target: { value: ',' } });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));
    expect(
      await screen.findByText('Digite um valor entre R$ 0,00 e R$ 10.000.000,00.'),
    ).toBeTruthy();
    expect(rpc).not.toHaveBeenCalled();
  });
});
