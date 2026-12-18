import type { HistoryMonth } from './api';

/** Melhor mês (maior sobra) e gasto médio por mês. */
export function highlights(months: HistoryMonth[]) {
  if (months.length === 0) return null;
  const best = months.reduce((a, b) => (b.realized_cents > a.realized_cents ? b : a));
  const spent = months.reduce((sum, m) => sum + m.fixed_cents + m.variable_cents, 0);
  return { best, averageSpent: Math.round(spent / months.length) };
}
