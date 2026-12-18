import { Link } from 'react-router';
import { Icon, type IconName } from '../components/Icon';
import { Page } from '../components/Page';
import { useToast } from '../components/useToast';
import { useHasHistory } from '../features/closing/api';
import { addMonths, formatMonth, monthInText, monthOf, todaySP } from '../lib/dates';
import { tr } from '../lib/i18n';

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

function AreaContent({ area, text = area.text }: { area: Area; text?: string }) {
  return (
    <>
      <span
        className={`flex size-13 shrink-0 items-center justify-center rounded-2xl text-white dark:text-[#0b110e] ${area.tone}`}
      >
        <Icon name={area.icon} className="size-7" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-lg font-semibold">{area.title}</span>
        <span className="block text-sm text-muted">{text}</span>
      </span>
      <Icon name="right" className="size-5 text-muted" />
    </>
  );
}

/** Entrada para tudo que organiza o mês: orçamento, fixos, renda, próximos meses e histórico. */
export function Planning() {
  const hasHistory = useHasHistory();
  const toast = useToast();
  const next = addMonths(monthOf(todaySP()), 1);
  const nextName = monthInText(next).split(' ')[0]!;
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
              <AreaContent area={area} />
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
              <AreaContent area={HISTORY} />
            </Link>
          )}
        </li>
      </ul>
    </Page>
  );
}
