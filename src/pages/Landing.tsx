import type { ComponentType } from 'react';
import { Link, Navigate } from 'react-router';
import { useSession } from '../app/session';
import { buttonClass } from '../components/buttonClass';
import { AppPreview } from '../features/landing/AppPreview';
import { Bills, Goals, Limits, NextMonths } from '../features/landing/Examples';
import { Simulator } from '../features/landing/Simulator';
import { tr } from '../lib/i18n';

const FEATURES: { title: string; text: string; tint: string; Visual: ComponentType }[] = [
  {
    title: tr('Nenhuma conta esquecida', 'No bill forgotten'),
    text: tr(
      'Cadastre uma vez o que se repete todo mês, até compra parcelada. O app avisa o que vence e você marca o que já pagou.',
      'Add once what repeats every month, even installments. The app tells you what is due and you check off what is paid.',
    ),
    tint: 'bg-cat-blue/10',
    Visual: Bills,
  },
  {
    title: tr('Um limite para cada gasto', 'A limit for each kind of spending'),
    text: tr(
      'Diga quanto quer gastar com mercado, lazer ou transporte e veja quanto ainda resta antes de passar.',
      'Say how much you want to spend on groceries, leisure or transport and see what is left before you go over.',
    ),
    tint: 'bg-cat-purple/10',
    Visual: Limits,
  },
  {
    title: tr('Caixinhas para os seus planos', 'Goals for your plans'),
    text: tr(
      'Separe dinheiro para a viagem ou para a reserva e saiba quanto guardar por mês para chegar no prazo.',
      'Set money aside for a trip or a safety net and know how much to save each month to get there on time.',
    ),
    tint: 'bg-cat-green/10',
    Visual: Goals,
  },
  {
    title: tr('Os próximos meses à vista', 'The coming months in sight'),
    text: tr(
      'Veja quanto deve sobrar nos próximos seis meses e o que muda quando uma parcela termina.',
      'See how much should be left over the next six months and what changes when an installment ends.',
    ),
    tint: 'bg-cat-orange/10',
    Visual: NextMonths,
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
            <div className="min-w-0 rounded-3xl bg-surface p-6 shadow-card">
              <f.Visual />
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
