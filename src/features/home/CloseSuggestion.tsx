import { useState } from 'react';
import { Link } from 'react-router';
import { useSession } from '../../app/session';
import { buttonClass } from '../../components/buttonClass';
import { Icon } from '../../components/Icon';
import { IconButton } from '../../components/IconButton';
import { addMonths, formatMonth, monthInText, monthOf, todaySP } from '../../lib/dates';
import { tr } from '../../lib/i18n';
import { useMonthSummary } from '../budget/api';
import { useClosings } from '../closing/api';

const dismissKey = (month: string) => `myfinance:closing-dismissed:${month.slice(0, 7)}`;

/** Sugere fechar o mês anterior, se ele teve movimento e ainda não foi fechado. Na demonstração, não. */
export function CloseSuggestion() {
  const demo = useSession().session?.user.is_anonymous;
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
  if (demo || dismissed || !hasData || !closings || closed) return null;

  return (
    <section
      aria-label={tr('Fechamento do mês', 'Month closing')}
      className="flex items-center gap-3 rounded-card bg-primary-soft py-3 pr-2 pl-5"
    >
      <Icon name="flag" className="hidden size-6 text-primary sm:block" />
      <div className="flex flex-1 flex-wrap items-center justify-between gap-3">
        <p className="font-medium">
          {tr(
            `${formatMonth(previous)} acabou. Quer fechar o mês?`,
            `${formatMonth(previous)} is over. Close the month?`,
          )}
        </p>
        <Link
          to={`/fechamento?mes=${previous.slice(0, 7)}`}
          className={buttonClass('primary', true)}
        >
          {tr(`Fechar ${monthInText(previous)}`, `Close ${monthInText(previous)}`)}
        </Link>
      </div>
      <IconButton
        icon="close"
        label={tr('Agora não', 'Not now')}
        onClick={() => {
          localStorage.setItem(dismissKey(previous), '1');
          setDismissed(true);
        }}
      />
    </section>
  );
}
