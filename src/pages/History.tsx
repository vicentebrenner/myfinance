import { useState } from 'react';
import { Link } from 'react-router';
import { Card } from '../components/Card';
import { CardTitle } from '../components/CardTitle';
import { Columns } from '../components/charts';
import { EmptyState } from '../components/EmptyState';
import { Icon } from '../components/Icon';
import { Page } from '../components/Page';
import { QueryStatus } from '../components/QueryStatus';
import { Segmented } from '../components/Segmented';
import { Stat } from '../components/Stat';
import { useCategoryMap } from '../features/categories/api';
import { useHistory, type HistoryMonth } from '../features/closing/api';
import { budgetResultText } from '../features/closing/closingText';
import { highlights } from '../features/closing/highlights';
import { useTransactionTotals } from '../features/transactions/useTransactionTotals';
import {
  addMonths,
  formatMonth,
  formatShortMonth,
  lastDayOf,
  monthInText,
  monthOf,
  todaySP,
} from '../lib/dates';
import { tr } from '../lib/i18n';
import { formatMoney } from '../lib/money';

export function History() {
  const current = monthOf(todaySP());
  const last = addMonths(current, -1);
  const history = useHistory(last);
  const [size, setSize] = useState<'6' | '12'>('6');
  const all = history.data ?? [];
  const months = all.slice(-Number(size));
  const [picked, setPicked] = useState<string>();
  const shown = months.find((m) => m.month === picked) ?? months.at(-1);
  const next = monthInText(addMonths(current, 1));

  return (
    <Page
      title={tr('Histórico', 'History')}
      description={tr('Como foram os seus meses anteriores.', 'How your previous months went.')}
      back={{ to: '/planejamento', label: tr('Voltar para Planejamento', 'Back to Planning') }}
      actions={
        all.length > 6 && (
          <Segmented
            label={tr('Período', 'Period')}
            value={size}
            options={[
              { value: '6', label: tr('6 meses', '6 months') },
              { value: '12', label: tr('12 meses', '12 months') },
            ]}
            onChange={setSize}
          />
        )
      }
    >
      <QueryStatus query={history}>
        {months.length === 0 ? (
          <Card>
            <EmptyState
              icon="clock"
              title={tr(
                `Seu primeiro mês aparece aqui em ${next}.`,
                `Your first month shows up here in ${next}.`,
              )}
            />
          </Card>
        ) : (
          <>
            <Highlights months={months} />
            <Card aria-labelledby="chart-title">
              <CardTitle id="chart-title">
                {tr('Entrou, saiu e sobrou', 'In, out and left over')}
              </CardTitle>
              {shown && (
                <p role="status" className="mb-4 flex flex-wrap gap-x-4 text-sm">
                  <strong>{formatMonth(shown.month)}</strong>
                  {[
                    { label: tr('Entrou', 'In'), cents: shown.income_cents },
                    { label: tr('Saiu', 'Out'), cents: shown.fixed_cents + shown.variable_cents },
                    { label: tr('Sobrou', 'Left over'), cents: shown.realized_cents },
                  ].map(({ label, cents }) => (
                    <span key={label} className="text-muted">
                      {label}{' '}
                      <span className="font-semibold text-text tabular-nums">
                        {formatMoney(cents)}
                      </span>
                    </span>
                  ))}
                </p>
              )}
              <Columns
                selected={shown?.month}
                onSelect={setPicked}
                data={months.map((m) => ({
                  key: m.month,
                  label: formatShortMonth(m.month),
                  name: formatMonth(m.month),
                  values: [m.income_cents, m.fixed_cents + m.variable_cents, m.realized_cents],
                }))}
                series={[
                  { label: tr('Entrou', 'In'), className: 'fill-cat-green' },
                  { label: tr('Saiu', 'Out'), className: 'fill-cat-orange' },
                  { label: tr('Sobrou', 'Left over'), className: 'fill-cat-blue' },
                ]}
                summary={months
                  .map((m) =>
                    tr(
                      `${formatMonth(m.month)}: sobrou ${formatMoney(m.realized_cents)}`,
                      `${formatMonth(m.month)}: ${formatMoney(m.realized_cents)} left over`,
                    ),
                  )
                  .join('. ')}
              />
            </Card>
            <ul
              aria-label={tr('Meses', 'Months')}
              className="grid gap-5 md:grid-cols-2 lg:grid-cols-3"
            >
              {[...all].reverse().map((m) => (
                <MonthCard key={m.month} month={m} />
              ))}
            </ul>
          </>
        )}
      </QueryStatus>
    </Page>
  );
}

function Highlights({ months }: { months: HistoryMonth[] }) {
  const { best, averageSpent } = highlights(months)!;
  const last = months.at(-1)!;
  const top = useTransactionTotals(months[0]!.month, lastDayOf(last.month)).data?.categories[0];
  const category = useCategoryMap().get(top?.id ?? '');
  return (
    <Card aria-labelledby="balance-title">
      <h2 id="balance-title" className="text-sm font-medium text-muted">
        {tr('Saldo acumulado', 'Accumulated balance')}
      </h2>
      <p
        className={`text-[2.5rem] leading-tight font-bold tracking-tight tabular-nums md:text-5xl ${last.accumulated_cents < 0 ? 'text-danger' : ''}`}
      >
        {formatMoney(last.accumulated_cents)}
      </p>
      <p className="text-sm text-muted">
        {tr(
          `Soma do que sobrou em todos os meses até ${monthInText(last.month)}.`,
          `Sum of what was left in every month up to ${monthInText(last.month)}.`,
        )}
      </p>
      <dl className="mt-4 grid gap-2 sm:grid-cols-3">
        <Stat label={tr('Melhor mês', 'Best month')} cents={best.realized_cents}>
          {formatMonth(best.month)}
        </Stat>
        <Stat label={tr('Gasto médio por mês', 'Average spending')} cents={averageSpent} />
        {top && category && (
          <Stat label={tr('O que mais pesou', 'Biggest category')} cents={top.cents}>
            {category.name}
          </Stat>
        )}
      </dl>
    </Card>
  );
}

/** Um mês; tocar abre o resumo do fechamento. */
function MonthCard({ month: m }: { month: HistoryMonth }) {
  const closed = m.closing_status === 'closed';
  return (
    <li>
      <Link
        to={`/fechamento?mes=${m.month.slice(0, 7)}`}
        className="flex h-full flex-col gap-1 rounded-card bg-surface p-5 shadow-card transition hover:-translate-y-0.5 hover:shadow-float"
      >
        <span className="flex items-center justify-between gap-2">
          <span className="font-semibold">{formatMonth(m.month)}</span>
          <Icon name="right" className="size-5 text-muted" />
        </span>
        <span
          className={`text-2xl font-bold tabular-nums ${m.realized_cents < 0 ? 'text-danger' : ''}`}
        >
          {formatMoney(m.realized_cents)}
        </span>
        <span className="text-sm text-muted">
          {tr(
            `Entrou ${formatMoney(m.income_cents)} · Saiu ${formatMoney(m.fixed_cents + m.variable_cents)}`,
            `In ${formatMoney(m.income_cents)} · Out ${formatMoney(m.fixed_cents + m.variable_cents)}`,
          )}
        </span>
        <span className="mt-2 flex flex-wrap gap-2 text-xs font-medium">
          <span
            className={`rounded-full px-2.5 py-1 ${closed ? 'bg-primary-soft text-primary' : 'bg-fill text-muted'}`}
          >
            {closed ? tr('Fechado', 'Closed') : tr('Não fechado', 'Not closed')}
          </span>
          {m.budget_count > 0 && (
            <span
              className={`rounded-full px-2.5 py-1 ${m.over_count > 0 ? 'bg-alert-soft text-alert-text' : 'bg-primary-soft text-primary'}`}
            >
              {budgetResultText(m.budget_count, m.over_count)}
            </span>
          )}
        </span>
      </Link>
    </li>
  );
}
