import { addMonths, monthOf } from '../../lib/dates';
import type { Movement } from './api';

/** Saldo no fim de cada mês, da primeira movimentação até `until` (ou até a última, se for depois). */
export function balanceByMonth(
  movements: Pick<Movement, 'occurred_on' | 'kind' | 'amount_cents'>[],
  until: string,
): { month: string; cents: number }[] {
  if (movements.length === 0) return [];
  const months = movements.map((m) => monthOf(m.occurred_on)).sort();
  const end = months.at(-1)! > until ? months.at(-1)! : until;
  const result: { month: string; cents: number }[] = [];
  let cents = 0;
  for (let month = months[0]!; month <= end; month = addMonths(month, 1)) {
    for (const m of movements)
      if (monthOf(m.occurred_on) === month)
        cents += m.kind === 'deposit' ? m.amount_cents : -m.amount_cents;
    result.push({ month, cents });
  }
  return result;
}
