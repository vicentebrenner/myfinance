import { describe, expect, it } from 'vitest';
import { formatBRL } from '../../lib/money';
import type { BudgetRow } from './api';
import { budgetStatusText } from './statusText';

const row = (status: string, budget: number | null, spent: number) =>
  ({ status, budget_cents: budget, spent_cents: spent }) as BudgetRow;

describe('budgetStatusText', () => {
  it('always says the state in words', () => {
    expect(budgetStatusText(row('none', null, 500))).toBe('Sem orçamento');
    expect(budgetStatusText(row('ok', 50000, 100))).toBe('Ok');
    expect(budgetStatusText(row('warning', 10000, 8000))).toBe('Atenção');
    expect(budgetStatusText(row('over', 50000, 65000))).toBe(`Passou ${formatBRL(15000)}`);
  });
});
