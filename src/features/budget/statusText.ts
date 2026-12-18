import { formatMoney } from '../../lib/money';
import type { BudgetRow } from './api';
import { tr } from '../../lib/i18n';

/** O estado sempre em texto, nunca só pela cor. */
export function budgetStatusText(row: BudgetRow): string {
  if (row.status === 'over')
    return tr(
      `Passou ${formatMoney(row.spent_cents - (row.budget_cents ?? 0))}`,
      `Over by ${formatMoney(row.spent_cents - (row.budget_cents ?? 0))}`,
    );
  if (row.budget_cents === null) return tr('Sem limite', 'No limit');
  const left = formatMoney(row.budget_cents - row.spent_cents);
  return row.status === 'warning'
    ? tr(`Só restam ${left}`, `Only ${left} left`)
    : tr(`Restam ${left}`, `${left} left`);
}
