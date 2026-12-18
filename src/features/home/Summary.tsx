import { Link } from 'react-router';
import { QueryStatus } from '../../components/QueryStatus';
import { addMonths, monthOf, todaySP } from '../../lib/dates';
import { formatBRL } from '../../lib/money';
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
  const previous = useMonthSummary(previousMonth);
  const closing = useClosings().data?.find((c) => c.month === month && c.status === 'closed');
  const s = summary.data;
  const p = previous.data;
  const past = month < current;
  const out = (x: { fixed_cents: number; variable_cents: number }) =>
    x.fixed_cents + x.variable_cents;
  const changes =
    s && p
      ? [
          compareText(s.income_cents, p.income_cents, 'de entradas', previousMonth),
          compareText(out(s), out(p), 'de gastos', previousMonth),
          compareText(s.saved_cents, p.saved_cents, 'guardado', previousMonth),
        ].filter((t): t is string => t !== null)
      : [];

  return (
    <section
      aria-labelledby="summary-title"
      className="flex flex-col gap-1 rounded-lg border border-border bg-surface p-5"
    >
      <h2 id="summary-title" className="text-sm font-medium text-muted">
        {past ? 'Sobra realizada' : 'Sobra prevista'}
      </h2>
      <QueryStatus query={summary}>
        {s && (
          <>
            <p className="text-4xl font-semibold">
              {formatBRL(past ? s.realized_cents : s.forecast_cents)}
            </p>
            <p>
              Entra {formatBRL(s.income_cents)} · Sai {formatBRL(out(s))}
            </p>
            {(s.saved_cents > 0 || s.withdrawn_cents > 0) && (
              <p className="text-sm">
                Guardado {formatBRL(s.saved_cents)}
                {s.withdrawn_cents > 0 && ` · Resgatado ${formatBRL(s.withdrawn_cents)}`}
              </p>
            )}
            {changes.map((text) => (
              <p key={text} className="text-sm text-muted">
                {text}
              </p>
            ))}
            {closing && closing.closing_adjustments.length > 0 && (
              <p className="text-sm">
                Total ajustado no fechamento.{' '}
                <Link
                  to={`/fechamento?mes=${month.slice(0, 7)}`}
                  className="text-primary underline"
                >
                  Ver fechamento
                </Link>
              </p>
            )}
            {month === current && (
              <p className="text-sm text-muted">Gasto até agora: {formatBRL(s.variable_cents)}</p>
            )}
          </>
        )}
      </QueryStatus>
    </section>
  );
}
