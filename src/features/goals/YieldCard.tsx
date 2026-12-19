import { Card } from '../../components/Card';
import { CardTitle } from '../../components/CardTitle';
import { LOCALE, tr } from '../../lib/i18n';
import { currency, formatMoney } from '../../lib/money';
import type { Goal } from './api';
import { useRates, yearYield } from './goalYield';

const percent = (n: number) => `${n.toLocaleString(LOCALE, { maximumFractionDigits: 2 })}%`;

/** Some sem as taxas: é um extra, não vale mostrar erro. */
export function YieldCard({ goal }: { goal: Goal }) {
  const show = currency === 'BRL' && !goal.archived_at && goal.balance_cents > 0;
  const rates = useRates(show).data;
  if (!show || !rates) return null;
  const gain = formatMoney(yearYield(goal.balance_cents, rates.cdi));
  return (
    <Card aria-labelledby="yield-title">
      <CardTitle id="yield-title">{tr('Se estivesse rendendo', 'If it were invested')}</CardTitle>
      <p className="text-2xl font-bold text-primary tabular-nums">+{gain}</p>
      <p className="text-muted">
        {tr(
          'em 12 meses a 100% do CDI, já sem o imposto.',
          'in 12 months at 100% of the CDI (Brazilian interbank rate), after tax.',
        )}
      </p>
      <p className="mt-3 text-sm text-muted">
        {tr(
          `CDI ${percent(rates.cdi)} e inflação ${percent(rates.ipca)} ao ano. É uma estimativa com as taxas de hoje.`,
          `CDI ${percent(rates.cdi)} and inflation ${percent(rates.ipca)} a year. An estimate using today's rates.`,
        )}
      </p>
    </Card>
  );
}
