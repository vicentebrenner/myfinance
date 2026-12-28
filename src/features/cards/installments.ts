import { addDays, addMonthsToDate } from '../../lib/dates';

export const MAX_INSTALLMENTS = 24;

/** Divide a compra em parcelas mensais; os centavos que sobram ficam na primeira. */
export function split(
  total: number,
  count: number,
  date: string,
  description: string | null,
): { amount_cents: number; occurred_on: string; description: string }[] {
  const each = Math.floor(total / count);
  return Array.from({ length: count }, (_, i) => ({
    amount_cents: i === 0 ? total - each * (count - 1) : each,
    occurred_on: addMonthsToDate(date, i),
    description: `${(description ?? '').slice(0, 130)} (${i + 1}/${count})`.trim(),
  }));
}

interface Dated {
  occurred_on: string;
  amount_cents: number;
}

/** Linhas da fatura que já entraram como parcela lançada no app: mesmo valor, até 3 dias de diferença. */
export function findLaunched(rows: Dated[], installments: Dated[]): number[] {
  const left = [...installments];
  return rows.flatMap((r, i) => {
    const at = left.findIndex(
      (s) =>
        s.amount_cents === r.amount_cents &&
        s.occurred_on >= addDays(r.occurred_on, -3) &&
        s.occurred_on <= addDays(r.occurred_on, 3),
    );
    if (at < 0) return [];
    left.splice(at, 1);
    return [i];
  });
}
