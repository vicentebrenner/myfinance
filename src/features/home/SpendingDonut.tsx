import { Card } from '../../components/Card';
import { CardTitle } from '../../components/CardTitle';
import { EmptyState } from '../../components/EmptyState';
import { QueryStatus } from '../../components/QueryStatus';
import { tr } from '../../lib/i18n';
import { CategoryDonut } from '../categories/CategoryDonut';
import { useMonthSpending } from '../closing/api';

/** Para onde foi o dinheiro: gastos do dia a dia do mês por categoria. */
export function SpendingDonut({ month }: { month: string }) {
  const spending = useMonthSpending(month);
  const rows = (spending.data ?? [])
    .filter((s) => s.considered_cents > 0)
    .sort((a, b) => b.considered_cents - a.considered_cents)
    .map((s) => ({ id: s.category_id, cents: s.considered_cents }));
  return (
    <Card aria-labelledby="spending-title">
      <CardTitle id="spending-title">
        {tr('Gastos por categoria', 'Spending by category')}
      </CardTitle>
      <QueryStatus query={spending}>
        {rows.length === 0 ? (
          <EmptyState
            compact
            icon="receipt"
            title={tr('Nenhum gasto neste mês.', 'No spending this month.')}
          />
        ) : (
          <CategoryDonut
            rows={rows}
            link={(id) => `/lancamentos?mes=${month.slice(0, 7)}&categoria=${id}`}
          />
        )}
      </QueryStatus>
    </Card>
  );
}
