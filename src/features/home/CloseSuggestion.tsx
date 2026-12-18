import { useState } from 'react';
import { Link } from 'react-router';
import { addMonths, formatMonth, monthInText, monthOf, todaySP } from '../../lib/dates';
import { useMonthSummary } from '../budget/api';
import { useClosings } from '../closing/api';
import { tr } from '../../lib/i18n';

const dismissKey = (month: string) => `myfinance:closing-dismissed:${month.slice(0, 7)}`;

/** Sugere fechar o mês anterior, se ele teve movimento e ainda não foi fechado. Não obriga. */
export function CloseSuggestion() {
  const previous = addMonths(monthOf(todaySP()), -1);
  const summary = useMonthSummary(previous).data;
  const closings = useClosings().data;
  const [dismissed, setDismissed] = useState(
    () => localStorage.getItem(dismissKey(previous)) !== null,
  );
  const hasData =
    !!summary &&
    [summary.income_cents, summary.fixed_cents, summary.variable_cents, summary.saved_cents].some(
      (v) => v !== 0,
    );
  const closed = closings?.some((c) => c.month === previous && c.status === 'closed');
  if (dismissed || !hasData || !closings || closed) return null;

  const name = monthInText(previous);
  return (
    <section
      aria-label={tr('Fechamento do mês', 'Month closing')}
      className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-primary bg-surface p-4"
    >
      <p>
        {tr(
          `${formatMonth(previous)} acabou. Quer fechar o mês?`,
          `${formatMonth(previous)} is over. Close the month?`,
        )}
      </p>
      <div className="flex gap-4">
        <button
          type="button"
          className="underline"
          onClick={() => {
            localStorage.setItem(dismissKey(previous), '1');
            setDismissed(true);
          }}
        >
          {tr('Agora não', 'Not now')}
        </button>
        <Link to={`/fechamento?mes=${previous.slice(0, 7)}`} className="text-primary underline">
          {tr(`Fechar ${name}`, `Close ${name}`)}
        </Link>
      </div>
    </section>
  );
}
