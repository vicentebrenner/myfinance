import type { ReactNode } from 'react';
import { Link, Navigate } from 'react-router';
import { useSession } from '../app/session';
import { buttonClass } from '../components/buttonClass';
import { Columns, Ring } from '../components/charts';
import { Icon, type IconName } from '../components/Icon';
import { ProgressBar } from '../components/ProgressBar';
import { CategoryBadge } from '../features/categories/CategoryBadge';
import { AppPreview } from '../features/landing/AppPreview';
import { Simulator } from '../features/landing/Simulator';
import { addMonths, formatShortMonth, monthOf, todaySP } from '../lib/dates';
import { tr } from '../lib/i18n';
import { formatMoney } from '../lib/money';

const BILLS = [
  { name: tr('Aluguel', 'Rent'), cents: 120000, color: 'teal', icon: 'home', paid: true },
  { name: 'Internet', cents: 9990, color: 'blue', icon: 'wifi', paid: true },
  { name: 'Streaming', cents: 3990, color: 'purple', icon: 'play', paid: false },
];

const LIMITS = [
  { name: tr('Mercado', 'Groceries'), color: 'green', icon: 'cart', spent: 54000, max: 80000 },
  { name: tr('Lazer', 'Leisure'), color: 'purple', icon: 'ticket', spent: 18500, max: 20000 },
  { name: tr('Transporte', 'Transport'), color: 'blue', icon: 'car', spent: 9000, max: 30000 },
];

const NEXT = [42000, 61000, 58000, 93000, 98000, 120000];

function Bills() {
  return (
    <ul className="flex flex-col gap-3">
      {BILLS.map((b) => (
        <li key={b.name} className="flex items-center gap-3">
          <span
            className={`flex size-6 items-center justify-center rounded-full ${b.paid ? 'bg-primary-btn text-on-primary' : 'border-2 border-muted/50'}`}
          >
            {b.paid && <Icon name="check" className="size-4" />}
          </span>
          <CategoryBadge color={b.color} icon={b.icon} />
          <span className="flex-1 font-medium">{b.name}</span>
          <span className="font-semibold tabular-nums">{formatMoney(b.cents)}</span>
        </li>
      ))}
    </ul>
  );
}

function Limits() {
  return (
    <ul className="flex flex-col gap-4">
      {LIMITS.map((l) => (
        <li key={l.name} className="flex items-center gap-3">
          <CategoryBadge color={l.color} icon={l.icon} />
          <div className="flex-1">
            <p className="mb-1.5 flex justify-between text-sm">
              <span className="font-medium">{l.name}</span>
              <span className="text-muted">
                {tr(
                  `restam ${formatMoney(l.max - l.spent)}`,
                  `${formatMoney(l.max - l.spent)} left`,
                )}
              </span>
            </p>
            <ProgressBar label={l.name} value={l.spent} max={l.max} tone={l.color} />
          </div>
        </li>
      ))}
    </ul>
  );
}

function Goals() {
  return (
    <div className="flex justify-around gap-4">
      {[
        { name: tr('Viagem', 'Trip'), percent: 68, icon: 'plane', stroke: 'stroke-cat-blue' },
        { name: tr('Reserva', 'Savings'), percent: 35, icon: 'shield', stroke: 'stroke-cat-green' },
      ].map((g) => (
        <div key={g.name} className="flex flex-col items-center gap-2">
          <Ring percent={g.percent} label={g.name} className={g.stroke} size="size-28">
            <Icon name={g.icon as IconName} className="size-9 text-muted" />
          </Ring>
          <span className="font-medium">{g.name}</span>
          <span className="text-sm text-muted">{g.percent}%</span>
        </div>
      ))}
    </div>
  );
}

function NextMonths() {
  const current = monthOf(todaySP());
  return (
    <Columns
      data={NEXT.map((cents, i) => {
        const month = addMonths(current, i + 1);
        return { key: month, label: formatShortMonth(month), values: [cents] };
      })}
      series={[{ label: tr('Sobra', 'Surplus'), className: 'fill-cat-orange' }]}
      summary=""
    />
  );
}

const FEATURES: { title: string; text: string; tint: string; visual: () => ReactNode }[] = [
  {
    title: tr('Nenhuma conta esquecida', 'No bill forgotten'),
    text: tr(
      'Cadastre uma vez o que se repete todo mês, até compra parcelada. O app avisa o que vence e você marca o que já pagou.',
      'Add once what repeats every month, even installments. The app tells you what is due and you check off what is paid.',
    ),
    tint: 'bg-cat-blue/10',
    visual: Bills,
  },
  {
    title: tr('Um limite para cada gasto', 'A limit for each kind of spending'),
    text: tr(
      'Diga quanto quer gastar com mercado, lazer ou transporte e veja quanto ainda resta antes de passar.',
      'Say how much you want to spend on groceries, leisure or transport and see what is left before you go over.',
    ),
    tint: 'bg-cat-purple/10',
    visual: Limits,
  },
  {
    title: tr('Caixinhas para os seus planos', 'Goals for your plans'),
    text: tr(
      'Separe dinheiro para a viagem ou para a reserva e saiba quanto guardar por mês para chegar no prazo.',
      'Set money aside for a trip or a safety net and know how much to save each month to get there on time.',
    ),
    tint: 'bg-cat-green/10',
    visual: Goals,
  },
  {
    title: tr('Os próximos meses à vista', 'The coming months in sight'),
    text: tr(
      'Veja quanto deve sobrar nos próximos seis meses e o que muda quando uma parcela termina.',
      'See how much should be left over the next six months and what changes when an installment ends.',
    ),
    tint: 'bg-cat-orange/10',
    visual: NextMonths,
  },
];

/** Porta de entrada do site. Os números das ilustrações são só exemplos. */
export function Landing() {
  const { session, loading } = useSession();
  if (!loading && session) return <Navigate to="/inicio" replace />;
  return (
    <main className="overflow-x-clip">
      <section className="mx-auto grid max-w-6xl items-center gap-12 px-4 py-14 sm:px-6 lg:grid-cols-[minmax(0,6fr)_minmax(0,5fr)] lg:py-24">
        <div className="flex flex-col items-start gap-6">
          <h1 className="text-[2.6rem] leading-[1.05] font-bold tracking-tight text-balance sm:text-6xl">
            {tr(
              'Saiba quanto vai sobrar antes do mês acabar',
              'Know what will be left before the month ends',
            )}
          </h1>
          <p className="max-w-xl text-lg text-muted sm:text-xl">
            {tr(
              'O MyFinance junta o que entra, as contas e os gastos do dia a dia e mostra um número: a sua sobra.',
              'MyFinance brings together your income, bills and daily spending and shows one number: what is left.',
            )}
          </p>
          <div className="flex flex-wrap gap-3">
            <Link to="/criar-conta" className={`${buttonClass()} min-h-13! px-7! text-lg`}>
              {tr('Criar conta grátis', 'Sign up for free')}
            </Link>
            <Link to="/demonstracao" className={`${buttonClass('soft')} min-h-13! px-7! text-lg`}>
              {tr('Testar sem conta', 'Try without an account')}
            </Link>
          </div>
        </div>
        <div className="relative flex justify-center">
          <div
            aria-hidden="true"
            className="absolute inset-0 m-auto size-72 rounded-full bg-cat-green/25 blur-3xl sm:size-96"
          />
          <div className="relative flex w-full justify-center">
            <AppPreview />
          </div>
        </div>
      </section>

      <section className="bg-primary-soft/70 py-16 sm:py-24">
        <div className="reveal mx-auto max-w-6xl px-4 sm:px-6">
          <h2 className="mb-2 text-center text-3xl font-bold sm:text-5xl">
            {tr('Quanto sobra para você?', 'How much is left for you?')}
          </h2>
          <p className="mb-8 text-center text-lg text-muted">
            {tr('Mexa nos valores e veja na hora.', 'Move the numbers and see it right away.')}
          </p>
          <Simulator />
        </div>
      </section>

      <div className="mx-auto flex max-w-6xl flex-col gap-8 px-4 py-16 sm:px-6 sm:py-24">
        {FEATURES.map((f, i) => (
          <section
            key={f.title}
            className={`reveal grid items-center gap-8 rounded-[2rem] p-6 sm:p-12 md:grid-cols-2 ${f.tint}`}
          >
            <div className={i % 2 === 1 ? 'md:order-2' : ''}>
              <h2 className="text-3xl font-bold text-balance sm:text-4xl">{f.title}</h2>
              <p className="mt-3 text-lg text-muted">{f.text}</p>
            </div>
            <div aria-hidden="true" className="rounded-3xl bg-surface p-6 shadow-card">
              {f.visual()}
            </div>
          </section>
        ))}
      </div>

      <section className="bg-primary-btn px-4 py-16 text-center text-on-primary sm:py-24">
        <h2 className="text-3xl font-bold text-balance sm:text-5xl">
          {tr('Comece pelo próximo gasto', 'Start with your next expense')}
        </h2>
        <p className="mx-auto mt-3 max-w-lg text-lg">
          {tr(
            'Leva um minuto para criar a conta e ver a sua primeira sobra.',
            'It takes a minute to sign up and see what is left for the first time.',
          )}
        </p>
        <Link
          to="/criar-conta"
          className="mt-7 inline-flex min-h-13 items-center rounded-full bg-white px-8 text-lg font-semibold text-[#1e5a3c] transition hover:bg-white/90"
        >
          {tr('Criar conta grátis', 'Sign up for free')}
        </Link>
        <p className="mt-12 flex justify-center gap-5 text-sm">
          <Link to="/termos" className="hover:underline">
            {tr('Termos', 'Terms')}
          </Link>
          <Link to="/privacidade" className="hover:underline">
            {tr('Privacidade', 'Privacy')}
          </Link>
        </p>
      </section>
    </main>
  );
}
