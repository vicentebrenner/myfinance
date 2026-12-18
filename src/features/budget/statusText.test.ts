import { describe, expect, it } from 'vitest';
import { formatMoney } from '../../lib/money';
import type { BudgetRow } from './api';
import { budgetStatusText } from './statusText';

const row = (status: string, budget: number | null, spent: number) =>
  ({ status, budget_cents: budget, spent_cents: spent }) as BudgetRow;

describe('budgetStatusText', () => {
  it('always says the state in words', () => {
    expect(budgetStatusText(row('none', null, 500))).toBe('Sem limite');
    expect(budgetStatusText(row('ok', 50000, 100))).toBe(`Restam ${formatMoney(49900)}`);
    expect(budgetStatusText(row('warning', 10000, 8000))).toBe(`Só restam ${formatMoney(2000)}`);
    expect(budgetStatusText(row('over', 50000, 65000))).toBe(`Passou ${formatMoney(15000)}`);
  });
});
