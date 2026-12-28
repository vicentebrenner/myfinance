import { Link } from 'react-router';
import { Icon, type IconName } from '../components/Icon';
import { Page } from '../components/Page';
import { useToast } from '../components/useToast';
import { useBudgetStatus } from '../features/budget/api';
import { useHasHistory, useHistory } from '../features/closing/api';
import { useForecast } from '../features/forecast/api';
import { useRecurringStatus } from '../features/recurring/api';
import { addMonths, formatMonth, monthNameInText, monthOf, todaySP } from '../lib/dates';
import { tr } from '../lib/i18n';
import { formatMoney } from '../lib/money';

interface Area {
  to: string;
  icon: IconName;
  tone: string;
  title: string;
  text: string;
}

const AREAS: Area[] = [
  {
    to: '/orcamento',
    icon: 'plan',
    tone: 'bg-cat-green',
    title: tr('Orçamento', 'Budget'),
    text: tr(
      'Quanto você quer gastar em cada categoria.',
      'How much you want to spend on each category.',
    ),
  },
  {
    to: '/fixos',
    icon: 'repeat',
    tone: 'bg-cat-blue',
    title: tr('Gastos fixos', 'Fixed expenses'),
    text: tr(
      'Contas que se repetem todo mês, como aluguel e internet.',
      'Bills that repeat every month, like rent and internet.',
    ),
  },
  {
    to: '/cartoes',
    icon: 'card',
    tone: 'bg-cat-indigo',
    title: tr('Cartões', 'Cards'),
    text: tr(
      'Quanto já tem na fatura e quando vence.',
      'How much is on the bill and when it is due.',
    ),
  },
  {
    to: '/assinaturas',
    icon: 'play',
    tone: 'bg-cat-pink',
    title: tr('Assinaturas', 'Subscriptions'),
    text: tr(
      'O que se repete todo mês nos seus lançamentos.',
      'What repeats every month in your transactions.',
    ),
  },
  {
    to: '/receitas',
    icon: 'wallet',
    tone: 'bg-cat-teal',
    title: tr('Renda mensal', 'Monthly income'),
    text: tr(
      'Dinheiro que entra todo mês, como salário.',
      'Money that comes in every month, like your salary.',
    ),
  },
  {
    to: '/proximos-meses',
    icon: 'calendar',
    tone: 'bg-cat-purple',
    title: tr('Próximos meses', 'Next months'),
    text: tr(
      'Quanto deve sobrar nos meses que vêm.',
      'How much should be left in the coming months.',
    ),
  },
];

const HISTORY: Area = {
  to: '/historico',
  icon: 'clock',
  tone: 'bg-cat-orange',
  title: tr('Histórico', 'History'),
  text: tr('Como foram os seus meses anteriores.', 'How your previous months went.'),
};

const cardClass =
  'flex h-full w-full items-center gap-4 rounded-card bg-surface p-5 text-left shadow-card transition hover:-translate-y-0.5 hover:shadow-float';

function AreaContent({
  area,
  text = area.text,
  number,
}: {
  area: Area;
  text?: string;
  number?: string | undefined;
}) {
  return (
    <>
      <span
        className={`flex size-13 shrink-0 items-center justify-center rounded-2xl text-white dark:text-[#0b110e] ${area.tone}`}
      >
        <Icon name={area.icon} className="size-7" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-lg font-semibold">{area.title}</span>
        {number ? (
          <span className="block font-medium text-primary tabular-nums">{number}</span>
        ) : (
          <span className="block text-sm text-muted">{text}</span>
        )}
      </span>
      <Icon name="right" className="size-5 text-muted" />
    </>
  );
}

/** O número de agora de cada área; sem dado, fica a descrição. */
function useNumbers(): Record<string, string | undefined> {
  const month = monthOf(todaySP());
  const last = addMonths(month, -1);
  const limits = (useBudgetStatus(month).data ?? []).filter((r) => r.budget_cents !== null);
  const items = useRecurringStatus(month).data ?? [];
  const next = useForecast().data?.[0];
  const past = useHistory(last).data?.find((m) => m.month === last);

  const left = limits.reduce((sum, r) => sum + r.budget_cents! - r.spent_cents, 0);
  const missing = (kind: string) =>
    items
      .filter((r) => r.kind === kind && r.status !== 'paid')
      .reduce((sum, r) => sum + r.amount_cents, 0);
  const has = (kind: string) => items.some((r) => r.kind === kind);
  const toPay = formatMoney(missing('expense'));
  const toReceive = formatMoney(missing('income'));
  const numbers: Record<string, string> = {};

  if (limits.length > 0)
    numbers['/orcamento'] =
      left >= 0
        ? tr(`Restam ${formatMoney(left)}`, `${formatMoney(left)} left`)
        : tr(`Passou ${formatMoney(-left)}`, `${formatMoney(-left)} over`);
  if (has('expense'))
    numbers['/fixos'] = missing('expense')
      ? tr(`Falta pagar ${toPay}`, `${toPay} left to pay`)
      : tr('Tudo pago', 'All paid');
  if (has('income'))
    numbers['/receitas'] = missing('income')
      ? tr(`Falta receber ${toReceive}`, `${toReceive} still to come`)
      : tr('Tudo recebido', 'All received');
  if (next)
    numbers['/proximos-meses'] = tr(
      `${formatMoney(next.forecast_cents)} de sobra em ${monthNameInText(next.month)}`,
      `${formatMoney(next.forecast_cents)} left in ${monthNameInText(next.month)}`,
    );
  if (past)
    numbers['/historico'] = tr(
      `${formatMoney(past.realized_cents)} de sobra em ${monthNameInText(last)}`,
      `${formatMoney(past.realized_cents)} left in ${monthNameInText(last)}`,
    );
  return numbers;
}

export function Planning() {
  const hasHistory = useHasHistory();
  const numbers = useNumbers();
  const toast = useToast();
  const next = addMonths(monthOf(todaySP()), 1);
  const nextName = monthNameInText(next);
  return (
    <Page
      title={tr('Planejamento', 'Planning')}
      description={tr(
        'Organize o mês e veja o que vem pela frente.',
        'Organize your month and see what is ahead.',
      )}
    >
      <ul className="grid gap-4 md:grid-cols-2">
        {AREAS.map((area) => (
          <li key={area.to}>
            <Link to={area.to} className={cardClass}>
              <AreaContent area={area} number={numbers[area.to]} />
            </Link>
          </li>
        ))}
        <li>
          {hasHistory === false ? (
            <button
              type="button"
              title={formatMonth(next)}
              onClick={() =>
                toast.show(
                  tr(
                    'Seu histórico começa quando o primeiro mês terminar.',
                    'Your history starts when the first month ends.',
                  ),
                )
              }
              className="flex w-full items-center gap-4 rounded-card bg-fill p-5 text-left"
            >
              <AreaContent
                area={{ ...HISTORY, tone: 'bg-cat-gray' }}
                text={tr(`Disponível em ${nextName}`, `Available in ${nextName}`)}
              />
            </button>
          ) : (
            <Link to={HISTORY.to} className={cardClass}>
              <AreaContent area={HISTORY} number={numbers[HISTORY.to]} />
            </Link>
          )}
        </li>
      </ul>
    </Page>
  );
}
