import { Link } from 'react-router';
import { buttonClass } from '../../components/buttonClass';
import { Card } from '../../components/Card';
import { CardTitle } from '../../components/CardTitle';
import { EmptyState } from '../../components/EmptyState';
import { QueryStatus } from '../../components/QueryStatus';
import { tr } from '../../lib/i18n';
import { formatMoney } from '../../lib/money';
import { useBudgetStatus } from '../budget/api';
import { BudgetBar } from '../budget/BudgetBar';
import { budgetStatusText } from '../budget/statusText';
import { useCategoryMap } from '../categories/api';
import { CategoryBadge } from '../categories/CategoryBadge';

/** Categorias com limite no mês, com a barra e o estado em texto. */
export function BudgetBars({ month }: { month: string }) {
  const status = useBudgetStatus(month);
  const categories = useCategoryMap();
  const rows = (status.data ?? []).filter((r) => r.budget_cents !== null);
  const to = `/orcamento?mes=${month.slice(0, 7)}`;
  return (
    <Card aria-labelledby="budget-title">
      <CardTitle id="budget-title" link={{ to, label: tr('Ver orçamento', 'See budget') }}>
        {tr('Orçamento do mês', 'Budget this month')}
      </CardTitle>
      <QueryStatus query={status}>
        {rows.length === 0 ? (
          <EmptyState
            compact
            icon="plan"
            title={tr('Nenhum orçamento neste mês.', 'No budget this month.')}
          >
            <Link to={to} className={buttonClass('soft', true)}>
              {tr('Definir orçamento', 'Set a budget')}
            </Link>
          </EmptyState>
        ) : (
          <ul className="flex flex-col gap-4">
            {rows.map((r) => {
              const category = categories.get(r.category_id);
              return (
                <li key={r.category_id} className="flex items-center gap-3">
                  <CategoryBadge color={category?.color} icon={category?.icon} />
                  <div className="min-w-0 flex-1">
                    <div className="mb-1.5 flex flex-wrap items-baseline justify-between gap-x-2">
                      <span className="font-medium">{r.name}</span>
                      <span className="text-sm text-muted">
                        {tr(
                          `${formatMoney(r.spent_cents)} de ${formatMoney(r.budget_cents!)} · `,
                          `${formatMoney(r.spent_cents)} of ${formatMoney(r.budget_cents!)} · `,
                        )}
                        <span
                          className={`font-semibold ${r.status === 'over' ? 'text-danger' : r.status === 'warning' ? 'text-alert-text' : 'text-text'}`}
                        >
                          {budgetStatusText(r)}
                        </span>
                      </span>
                    </div>
                    <BudgetBar row={r} color={category?.color} />
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </QueryStatus>
    </Card>
  );
}
