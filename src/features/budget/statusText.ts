import { formatBRL } from '../../lib/money';
import type { BudgetRow } from './api';
import { tr } from '../../lib/i18n';

const TEXTS: Record<string, string> = {
  none: tr('Sem orçamento', 'No budget'),
  ok: tr('Ok', 'OK'),
  warning: tr('Atenção', 'Careful'),
};

/** O estado sempre em texto, nunca só pela cor. */
export function budgetStatusText(row: BudgetRow): string {
  if (row.status === 'over')
    return tr(
      `Passou ${formatBRL(row.spent_cents - (row.budget_cents ?? 0))}`,
      `Over by ${formatBRL(row.spent_cents - (row.budget_cents ?? 0))}`,
    );
  return TEXTS[row.status] ?? '';
}
