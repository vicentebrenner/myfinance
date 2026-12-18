import { Link } from 'react-router';
import { Card } from '../components/Card';
import { CardTitle } from '../components/CardTitle';
import { Columns } from '../components/charts';
import { Icon } from '../components/Icon';
import { Page } from '../components/Page';
import { QueryStatus } from '../components/QueryStatus';
import { useForecast, type ForecastMonth } from '../features/forecast/api';
import { useCommitments, type CommitmentRow } from '../features/recurring/api';
import {
  addMonths,
  formatMonth,
  formatShortMonth,
  monthInText,
  monthOf,
  todaySP,
} from '../lib/dates';
import { tr } from '../lib/i18n';
import { formatMoney } from '../lib/money';

/** Seis meses à frente: sobra em destaque, o que muda e o caminho para editar cada parte. */
export function Forecast() {
  const forecast = useForecast();
  const commitments = useCommitments(monthOf(todaySP()));
  const months = forecast.data ?? [];

  return (
    <Page
      title={tr('Próximos meses', 'Next months')}
      description={tr(
        'Quanto deve sobrar nos meses que vêm.',
        'How much should be left in the coming months.',
      )}
      back={{ to: '/planejamento', label: tr('Voltar para Planejamento', 'Back to Planning') }}
    >
      <QueryStatus query={forecast}>
        <Card aria-labelledby="forecast-title">
          <CardTitle id="forecast-title">{tr('Sobra prevista', 'Projected surplus')}</CardTitle>
          <Columns
            data={months.map((m) => ({
              key: m.month,
              label: formatShortMonth(m.month),
              values: [m.forecast_cents],
            }))}
            series={[{ label: tr('Sobra', 'Surplus'), className: 'fill-cat-green' }]}
            summary={months
              .map((m) => `${formatMonth(m.month)}: ${formatMoney(m.forecast_cents)}`)
              .join('. ')}
          />
        </Card>
        {months.some((m) => m.budget_estimated) && (
          <p className="px-1 text-sm text-muted">
            {tr(
              'Nos meses sem orçamento definido, a previsão repete o último que você definiu.',
              'Months without a budget use the last one you set.',
            )}
          </p>
        )}
        <ul
          aria-label={tr('Previsão por mês', 'Forecast by month')}
          className="flex flex-col gap-5"
        >
          {months.map((m, i) => (
            <MonthCard
              key={m.month}
              month={m}
              previous={months[i - 1]}
              ended={(commitments.data ?? []).filter((c) => c.end_month === addMonths(m.month, -1))}
            />
          ))}
        </ul>
      </QueryStatus>
    </Page>
  );
}

function changeText(diff: number, month: string) {
  const name = monthInText(month);
  return diff > 0
    ? tr(`${formatMoney(diff)} a mais que em ${name}`, `${formatMoney(diff)} more than in ${name}`)
    : tr(
        `${formatMoney(-diff)} a menos que em ${name}`,
        `${formatMoney(-diff)} less than in ${name}`,
      );
}

function MonthCard({
  month: m,
  previous,
  ended,
}: {
  month: ForecastMonth;
  previous: ForecastMonth | undefined;
  /** Contas cuja última cobrança foi no mês anterior. */
  ended: CommitmentRow[];
}) {
  const name = formatMonth(m.month);
  const mes = m.month.slice(0, 7);
  const diff = previous ? m.forecast_cents - previous.forecast_cents : 0;
  const changes = [
    ...(previous && diff !== 0 ? [changeText(diff, previous.month)] : []),
    ...ended.map((c) => tr(`${c.name} já terminou`, `${c.name} is over`)),
  ];
  const blocks = [
    { to: '/receitas', label: tr('Entra', 'Income'), cents: m.income_cents },
    { to: '/fixos', label: tr('Fixos', 'Fixed'), cents: m.fixed_cents },
    { to: '/orcamento', label: tr('Orçamento', 'Budget'), cents: m.budget_cents },
  ];
  const estimated = m.budget_estimated;
  // Só aparece o que existe no mês; lançamento com data futura também conta.
  const extra = [
    [tr('Já lançado', 'Already spent'), m.variable_cents],
    [tr('Guardado', 'Saved'), m.saved_cents],
    [tr('Resgatado', 'Withdrawn'), m.withdrawn_cents],
  ].filter(([, cents]) => cents !== 0) as [string, number][];
  const negative = m.forecast_cents < 0;

  return (
    <Card as="li" className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
      <div className="flex min-w-0 flex-col gap-3">
        <h2 className="text-lg font-semibold">{name}</h2>
        <ul className="flex flex-wrap gap-2">
          {blocks.map((b) => (
            <li key={b.to} className="flex-1 sm:flex-none">
              <Link
                to={`${b.to}?mes=${mes}`}
                aria-label={tr(
                  `Editar ${b.label} de ${name}: ${formatMoney(b.cents)}`,
                  `Edit ${b.label} for ${name}: ${formatMoney(b.cents)}`,
                )}
                className="flex h-full min-w-32 flex-col rounded-2xl bg-fill/60 px-4 py-2.5 hover:bg-fill"
              >
                <span className="flex items-center justify-between gap-2 text-sm text-muted">
                  {b.to === '/orcamento' && estimated
                    ? tr('Orçamento estimado', 'Estimated budget')
                    : b.label}
                  <Icon name="pencil" className="size-4" />
                </span>
                <span className="font-semibold tabular-nums">
                  {b.cents === 0 && b.to === '/orcamento' ? (
                    <span className="text-primary">{tr('+ Definir', '+ Set')}</span>
                  ) : (
                    formatMoney(b.cents)
                  )}
                </span>
              </Link>
            </li>
          ))}
        </ul>
        {extra.length > 0 && (
          <p className="text-sm text-muted">
            {extra.map(([label, cents]) => `${label} ${formatMoney(cents)}`).join(' · ')}
          </p>
        )}
      </div>
      <div className="shrink-0 border-t border-border pt-4 lg:border-t-0 lg:pt-0 lg:text-right">
        <p className="text-sm text-muted">{tr('Sobra prevista', 'Projected surplus')}</p>
        <p
          className={`text-3xl font-bold tabular-nums ${negative ? 'text-danger' : 'text-primary'}`}
        >
          {formatMoney(m.forecast_cents)}
        </p>
        {negative && (
          <p className="text-sm font-medium text-danger">
            {tr('Vai faltar dinheiro', "You'll be short")}
          </p>
        )}
        {changes.map((text) => (
          <p key={text} className="text-sm text-muted">
            {text}
          </p>
        ))}
      </div>
    </Card>
  );
}
