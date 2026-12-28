import { addDays } from '../../lib/dates';
import type { Bill } from '../cards/api';
import type { RecurringStatusRow } from '../recurring/api';

/** Gastos não pagos que vencem até hoje + 7 dias (os atrasados sempre entram), por vencimento. */
export function dueSoon(rows: RecurringStatusRow[], today: string): RecurringStatusRow[] {
  const limit = addDays(today, 7);
  return rows
    .filter((r) => r.kind === 'expense' && r.status !== 'paid')
    .filter((r) => r.status === 'late' || r.due_on <= limit)
    .sort((a, b) => a.due_on.localeCompare(b.due_on));
}

/** Faturas fechadas que vencem nos mesmos 7 dias, e as atrasadas. */
export function billsDueSoon(bills: Bill[], today: string): Bill[] {
  const limit = addDays(today, 7);
  return bills
    .filter((b) => b.status === 'late' || (b.status === 'closed' && b.due_on <= limit))
    .sort((a, b) => a.due_on.localeCompare(b.due_on));
}
