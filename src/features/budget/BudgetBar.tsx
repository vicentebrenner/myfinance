import type { BudgetRow } from './api';

/** Barra do gasto contra o teto. `<progress>` nativo: sem estilo inline (CSP). */
export function BudgetBar({ row }: { row: BudgetRow }) {
  if (!row.budget_cents) return null;
  const color =
    row.status === 'over'
      ? '[&::-webkit-progress-value]:bg-danger [&::-moz-progress-bar]:bg-danger'
      : row.status === 'warning'
        ? '[&::-webkit-progress-value]:bg-alert [&::-moz-progress-bar]:bg-alert'
        : '[&::-webkit-progress-value]:bg-primary [&::-moz-progress-bar]:bg-primary';
  return (
    <progress
      aria-label={`Gasto de ${row.name}`}
      max={row.budget_cents}
      value={Math.min(row.spent_cents, row.budget_cents)}
      className={`h-2 w-full overflow-hidden rounded-full [&::-webkit-progress-bar]:bg-track ${color}`}
    />
  );
}
