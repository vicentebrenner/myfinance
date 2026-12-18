import { ProgressBar } from '../../components/ProgressBar';
import { tr } from '../../lib/i18n';
import type { BudgetRow } from './api';

/** Gasto contra o limite, na cor da categoria; passou, fica vermelha (o texto ao lado também diz). */
export function BudgetBar({ row, color }: { row: BudgetRow; color: string | undefined }) {
  if (!row.budget_cents) return null;
  return (
    <ProgressBar
      label={tr(`Gasto de ${row.name}`, `Spent on ${row.name}`)}
      max={row.budget_cents}
      value={row.spent_cents}
      tone={row.status === 'over' ? 'danger' : color}
    />
  );
}
