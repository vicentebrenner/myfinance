import { Link } from 'react-router';
import { Card } from '../../components/Card';
import { QueryStatus } from '../../components/QueryStatus';
import { Stat } from '../../components/Stat';
import { addMonths, monthInText, monthOf, todaySP } from '../../lib/dates';
import { tr } from '../../lib/i18n';
import { formatMoney } from '../../lib/money';
import { useMonthSummary } from '../budget/api';
import { useClosings } from '../closing/api';
import { compareText } from './compareText';

/**
 * Número principal do mês: sobra prevista no mês atual e nos futuros, realizada nos passados.
 * Os valores vêm de `month_summary`; aqui só se escolhe o que mostrar.
 */
export function Summary({ month }: { month: string }) {
  const current = monthOf(todaySP());
  const previousMonth = addMonths(month, -1);
  const summary = useMonthSummary(month);
  const p = useMonthSummary(previousMonth).data;
  const closing = useClosings().data?.find((c) => c.month === month && c.status === 'closed');
  const s = summary.data;
  const past = month < current;
  const out = (x: { fixed_cents: number; variable_cents: number }) =>
    x.fixed_cents + x.variable_cents;
  const previousName = monthInText(previousMonth).split(' ')[0]!;
  const compare = (now: number, before: number) =>
    compareText(now, before, previousMonth) ??
    tr(`igual a ${previousName}`, `same as ${previousName}`);
  const left = s ? (past ? s.realized_cents : s.forecast_cents) : 0;

  return (
    <Card aria-labelledby="summary-title" className="max-lg:order-first">
      <h2 id="summary-title" className="text-sm font-medium text-muted">
        {past ? tr('Sobra realizada', 'Actual surplus') : tr('Sobra prevista', 'Projected surplus')}
      </h2>
      <QueryStatus query={summary}>
        {s && (
          <>
            <p
              className={`text-[2.5rem] leading-tight font-bold tracking-tight tabular-nums md:text-5xl ${left < 0 ? 'text-danger' : ''}`}
            >
              {formatMoney(left)}
            </p>
            {month === current && (
              <p className="mt-1 text-sm text-muted">
                {tr(
                  `Gasto até agora: ${formatMoney(s.variable_cents)}`,
                  `Spent so far: ${formatMoney(s.variable_cents)}`,
                )}
              </p>
            )}
            <dl className="mt-4 grid gap-2 sm:grid-cols-3">
              <Stat label={tr('Entra', 'In')} cents={s.income_cents}>
                {p && compare(s.income_cents, p.income_cents)}
              </Stat>
              <Stat label={tr('Sai', 'Out')} cents={out(s)}>
                {p && compare(out(s), out(p))}
              </Stat>
              <Stat label={tr('Guardado', 'Saved')} cents={s.saved_cents}>
                {s.withdrawn_cents > 0
                  ? tr(
                      `Resgatado ${formatMoney(s.withdrawn_cents)}`,
                      `Withdrawn ${formatMoney(s.withdrawn_cents)}`,
                    )
                  : p && compare(s.saved_cents, p.saved_cents)}
              </Stat>
            </dl>
            {closing && closing.closing_adjustments.length > 0 && (
              <p className="mt-3 text-sm">
                {tr('Total ajustado no fechamento. ', 'Total adjusted at closing. ')}
                <Link
                  to={`/fechamento?mes=${month.slice(0, 7)}`}
                  className="font-medium text-primary hover:underline"
                >
                  {tr('Ver fechamento', 'See closing')}
                </Link>
              </p>
            )}
          </>
        )}
      </QueryStatus>
    </Card>
  );
}
