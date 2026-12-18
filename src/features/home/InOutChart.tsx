import { Card } from '../../components/Card';
import { CardTitle } from '../../components/CardTitle';
import { Columns } from '../../components/charts';
import { QueryStatus } from '../../components/QueryStatus';
import { formatMonth, formatShortMonth } from '../../lib/dates';
import { tr } from '../../lib/i18n';
import { formatMoney } from '../../lib/money';
import { useHistory } from '../closing/api';

/** Entrou e saiu nos últimos 6 meses. Com um mês só, não há o que comparar. */
export function InOutChart({ month }: { month: string }) {
  const history = useHistory(month);
  const months = (history.data ?? []).slice(-6);
  if (history.data && months.length < 2) return null;
  return (
    <Card aria-labelledby="inout-title">
      <CardTitle id="inout-title">{tr('Entrou e saiu', 'Money in and out')}</CardTitle>
      <QueryStatus query={history}>
        <Columns
          data={months.map((m) => ({
            key: m.month,
            label: formatShortMonth(m.month),
            values: [m.income_cents, m.fixed_cents + m.variable_cents],
          }))}
          series={[
            { label: tr('Entrou', 'In'), className: 'fill-cat-green' },
            { label: tr('Saiu', 'Out'), className: 'fill-cat-orange' },
          ]}
          summary={months
            .map((m) =>
              tr(
                `${formatMonth(m.month)}: entrou ${formatMoney(m.income_cents)}, saiu ${formatMoney(m.fixed_cents + m.variable_cents)}`,
                `${formatMonth(m.month)}: in ${formatMoney(m.income_cents)}, out ${formatMoney(m.fixed_cents + m.variable_cents)}`,
              ),
            )
            .join('. ')}
        />
      </QueryStatus>
    </Card>
  );
}
