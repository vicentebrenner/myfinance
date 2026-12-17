import { formatBRL } from '../../lib/money';
import type { BudgetRow } from './api';

const TEXTS: Record<string, string> = { none: 'Sem orçamento', ok: 'Ok', warning: 'Atenção' };

/** O estado sempre em texto, nunca só pela cor. */
export function budgetStatusText(row: BudgetRow): string {
  if (row.status === 'over')
    return `Passou ${formatBRL(row.spent_cents - (row.budget_cents ?? 0))}`;
  return TEXTS[row.status] ?? '';
}
