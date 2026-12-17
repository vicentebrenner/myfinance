import { addDays } from '../../lib/dates';
import type { RecurringStatusRow } from '../recurring/api';

/** Gastos não pagos que vencem até hoje + 7 dias (os atrasados sempre entram), por vencimento. */
export function dueSoon(rows: RecurringStatusRow[], today: string): RecurringStatusRow[] {
  const limit = addDays(today, 7);
  return rows
    .filter((r) => r.kind === 'expense' && r.status !== 'paid')
    .filter((r) => r.status === 'late' || r.due_on <= limit)
    .sort((a, b) => a.due_on.localeCompare(b.due_on));
}
