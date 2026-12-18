import { Link } from 'react-router';
import { QueryStatus } from '../../components/QueryStatus';
import { formatBRL } from '../../lib/money';
import { useBudgetStatus } from '../budget/api';
import { BudgetBar } from '../budget/BudgetBar';
import { budgetStatusText } from '../budget/statusText';
import { tr } from '../../lib/i18n';

/** Categorias com teto no mês, com a barra e o estado em texto. */
export function BudgetBars({ month }: { month: string }) {
  const status = useBudgetStatus(month);
  const rows = (status.data ?? []).filter((r) => r.budget_cents !== null);
  const link = `/orcamento?mes=${month.slice(0, 7)}`;
  return (
    <section aria-labelledby="budget-title" className="flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <h2 id="budget-title" className="text-lg font-semibold">
          {tr('Orçamento do mês', 'Budget this month')}
        </h2>
        <Link to={link} className="text-primary underline">
          {tr('Ver orçamento', 'See budget')}
        </Link>
      </div>
      <QueryStatus query={status}>
        {rows.length === 0 ? (
          <p className="text-muted">{tr('Nenhum orçamento neste mês.', 'No budget this month.')}</p>
        ) : (
          <ul className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-surface">
            {rows.map((r) => (
              <li key={r.category_id} className="flex flex-col gap-2 p-4">
                <div className="flex flex-wrap justify-between gap-2">
                  <span className="font-medium">{r.name}</span>
                  <span className="text-sm">
                    {tr(
                      `${formatBRL(r.spent_cents)} de ${formatBRL(r.budget_cents!)} · `,
                      `${formatBRL(r.spent_cents)} of ${formatBRL(r.budget_cents!)} · `,
                    )}
                    <span className="font-medium">{budgetStatusText(r)}</span>
                  </span>
                </div>
                <BudgetBar row={r} />
              </li>
            ))}
          </ul>
        )}
      </QueryStatus>
    </section>
  );
}
