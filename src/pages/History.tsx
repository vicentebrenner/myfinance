import { useState } from 'react';
import { Link } from 'react-router';
import { QueryStatus } from '../components/QueryStatus';
import { useHistory, type HistoryMonth } from '../features/closing/api';
import { budgetResultText } from '../features/closing/closingText';
import { addMonths, formatMonth, monthOf, todaySP } from '../lib/dates';
import { formatBRL } from '../lib/money';
import { tr } from '../lib/i18n';

export function History() {
  const last = addMonths(monthOf(todaySP()), -1);
  const history = useHistory(last);
  const months = history.data ?? [];
  const years = [...new Set(months.map((m) => m.month.slice(0, 4)))];
  const [chosen, setChosen] = useState<string>();
  const year = chosen && years.includes(chosen) ? chosen : years.at(-1);
  const index = year ? years.indexOf(year) : -1;
  const ofYear = months.filter((m) => m.month.startsWith(year ?? '-'));

  return (
    <main className="mx-auto flex max-w-3xl flex-col gap-6 px-5 py-8">
      <h1 className="text-2xl font-semibold">{tr('Histórico', 'History')}</h1>
      <QueryStatus query={history}>
        {months.length === 0 ? (
          <p className="rounded-lg border border-border bg-surface p-5">
            {tr(
              'Ainda não há meses anteriores com dados.',
              'There are no previous months with data yet.',
            )}
          </p>
        ) : (
          <>
            <section
              aria-label={tr('Saldo acumulado', 'Accumulated balance')}
              className="flex flex-col gap-1 rounded-lg border border-border bg-surface p-5"
            >
              <h2 className="text-sm font-medium text-muted">
                {tr('Saldo acumulado', 'Accumulated balance')}
              </h2>
              <p className="text-4xl font-semibold">
                {formatBRL(months.at(-1)!.accumulated_cents)}
              </p>
              <p className="text-sm text-muted">
                {tr(
                  `Soma do que sobrou em todos os meses até ${formatMonth(last).toLowerCase()}.`,
                  `Sum of what was left in every month up to ${formatMonth(last)}.`,
                )}
              </p>
            </section>
            <div className="flex items-center justify-center gap-4">
              <button
                type="button"
                aria-label={tr('Ano anterior', 'Previous year')}
                disabled={index <= 0}
                onClick={() => setChosen(years[index - 1])}
                className="min-h-11 min-w-11 rounded-lg border border-border disabled:opacity-40"
              >
                ‹
              </button>
              <h2 className="text-lg font-semibold">{year}</h2>
              <button
                type="button"
                aria-label={tr('Próximo ano', 'Next year')}
                disabled={index >= years.length - 1}
                onClick={() => setChosen(years[index + 1])}
                className="min-h-11 min-w-11 rounded-lg border border-border disabled:opacity-40"
              >
                ›
              </button>
            </div>
            <YearChart year={year!} months={ofYear} />
            <ul
              aria-label={tr(`Meses de ${year}`, `Months of ${year}`)}
              className="flex flex-col gap-3"
            >
              {[...ofYear].reverse().map((m) => (
                <MonthCard key={m.month} month={m} />
              ))}
            </ul>
          </>
        )}
      </QueryStatus>
    </main>
  );
}

/** Sobra realizada de cada mês do ano. Os valores estão na lista abaixo, então o gráfico tem só um rótulo geral. */
function YearChart({ year, months }: { year: string; months: HistoryMonth[] }) {
  const byMonth = new Map(months.map((m) => [Number(m.month.slice(5, 7)), m.realized_cents]));
  const values = [...byMonth.values()];
  const max = Math.max(1, ...values.map(Math.abs));
  const hasNegative = values.some((v) => v < 0);
  const zero = hasNegative ? 60 : 110;
  const scale = (hasNegative ? 55 : 105) / max;
  return (
    <figure className="flex flex-col gap-2 rounded-lg border border-border bg-surface p-4">
      <figcaption className="text-sm text-muted">
        {tr(`Sobra realizada por mês em ${year}`, `Actual surplus by month in ${year}`)}
      </figcaption>
      <svg
        viewBox="0 0 240 130"
        role="img"
        aria-label={tr(
          `Gráfico da sobra realizada em ${year}`,
          `Chart of the actual surplus in ${year}`,
        )}
      >
        <line x1="0" x2="240" y1={zero} y2={zero} stroke="var(--color-border)" />
        {Array.from({ length: 12 }, (_, i) => {
          const value = byMonth.get(i + 1);
          const h = value === undefined ? 0 : Math.abs(value) * scale;
          return (
            <g key={i}>
              {value !== undefined && (
                <rect
                  x={i * 20 + 4}
                  y={value >= 0 ? zero - h : zero}
                  width="12"
                  height={Math.max(h, 1)}
                  rx="2"
                  fill={value >= 0 ? 'var(--color-primary)' : 'var(--color-alert)'}
                />
              )}
              <text
                x={i * 20 + 10}
                y="127"
                textAnchor="middle"
                fontSize="8"
                fill="var(--color-muted)"
              >
                {'JFMAMJJASOND'[i]}
              </text>
            </g>
          );
        })}
      </svg>
    </figure>
  );
}

function MonthCard({ month: m }: { month: HistoryMonth }) {
  const closed = m.closing_status === 'closed';
  const mes = m.month.slice(0, 7);
  return (
    <li className="flex flex-col gap-2 rounded-lg border border-border bg-surface p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="font-semibold">{formatMonth(m.month)}</h3>
        <span className="text-sm">
          {closed ? tr('Fechado', 'Closed') : tr('Não fechado', 'Not closed')}
        </span>
      </div>
      <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm sm:grid-cols-3">
        <Item label={tr('Entrou', 'In')} value={m.income_cents} />
        <Item label={tr('Saiu', 'Out')} value={m.fixed_cents + m.variable_cents} />
        <Item label={tr('Guardou', 'Saved')} value={m.saved_cents - m.withdrawn_cents} />
        <Item label={tr('Sobrou', 'Left')} value={m.realized_cents} />
        <Item label={tr('Saldo acumulado', 'Accumulated balance')} value={m.accumulated_cents} />
      </dl>
      <p className="text-sm">{budgetResultText(m.budget_count, m.over_count)}</p>
      <Link to={`/fechamento?mes=${mes}`} className="self-start text-primary underline">
        {closed ? tr('Ver fechamento', 'See closing') : tr('Fechar mês', 'Close month')}
        <span className="sr-only">
          {tr(` de ${formatMonth(m.month).toLowerCase()}`, ` of ${formatMonth(m.month)}`)}
        </span>
      </Link>
    </li>
  );
}

function Item({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex flex-col">
      <dt className="text-muted">{label}</dt>
      <dd className="font-medium tabular-nums">{formatBRL(value)}</dd>
    </div>
  );
}
