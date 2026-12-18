import { Link, Navigate } from 'react-router';
import { useSession } from '../app/session';
import { Logo } from '../components/Logo';
import homeDark from '../../docs/screenshots/inicio-escuro-celular.webp';
import homeDarkEn from '../../docs/screenshots/inicio-escuro-celular-en.webp';
import homeLight from '../../docs/screenshots/inicio-claro-celular.webp';
import homeLightEn from '../../docs/screenshots/inicio-claro-celular-en.webp';
import { lang, tr } from '../lib/i18n';

const FEATURES = [
  {
    title: tr('Veja quanto sobra no mês', 'See how much is left each month'),
    text: tr(
      'Renda, gastos fixos e gastos do dia a dia num lugar só, com a sobra prevista sempre à vista.',
      'Income, fixed expenses and day-to-day spending in one place, with the projected surplus always in sight.',
    ),
  },
  {
    title: tr('Fixos e parcelados sob controle', 'Fixed expenses and installments under control'),
    text: tr(
      'Aluguel, internet, assinaturas e compras parceladas, com o que já foi pago e o que vence.',
      'Rent, internet, subscriptions and installment purchases, with what is paid and what is due.',
    ),
  },
  {
    title: tr('Orçamento por categoria', 'Budget by category'),
    text: tr(
      'Defina um teto para mercado, lazer ou transporte e acompanhe antes de estourar.',
      'Set a limit for groceries, leisure or transport and keep track before you go over it.',
    ),
  },
];

/** Um print por tema; o navegador só baixa o que aparece. */
const SHOTS = [
  { src: lang === 'en' ? homeLightEn : homeLight, className: 'dark:hidden' },
  { src: lang === 'en' ? homeDarkEn : homeDark, className: 'hidden dark:block' },
];

export function Landing() {
  const { session, loading } = useSession();
  if (!loading && session) return <Navigate to="/inicio" replace />;
  return (
    <main className="mx-auto max-w-3xl px-5 py-12">
      <h1 aria-label="MyFinance" className="m-0">
        <Logo />
      </h1>
      <p className="mt-4 text-lg">
        {tr(
          'Controle simples das finanças pessoais: o que entra, o que sai e quanto sobra.',
          'Simple personal finance tracking: what comes in, what goes out and how much is left.',
        )}
      </p>
      <div className="mt-6 flex flex-wrap gap-3">
        <Link
          to="/criar-conta"
          className="rounded-md bg-primary-btn px-4 py-2 font-medium text-on-primary"
        >
          {tr('Criar conta', 'Sign up')}
        </Link>
        <Link
          to="/entrar"
          className="rounded-md border border-border bg-surface px-4 py-2 font-medium"
        >
          {tr('Entrar', 'Sign in')}
        </Link>
        <Link
          to="/demonstracao"
          className="rounded-md border border-border bg-surface px-4 py-2 font-medium"
        >
          {tr('Testar sem conta', 'Try without an account')}
        </Link>
      </div>
      <div className="mt-12 grid gap-4 md:grid-cols-3">
        {FEATURES.map((f) => (
          <section key={f.title} className="rounded-lg border border-border bg-surface p-5">
            <h2 className="font-semibold">{f.title}</h2>
            <p className="mt-2 text-sm text-muted">{f.text}</p>
          </section>
        ))}
      </div>
      {SHOTS.map((shot) => (
        <img
          key={shot.src}
          src={shot.src}
          alt={tr(
            'Início do MyFinance no celular com dados fictícios: sobra prevista, orçamento do mês e vencimentos',
            'MyFinance home screen on a phone with sample data: projected surplus, monthly budget and due dates',
          )}
          width={375}
          height={812}
          loading="lazy"
          className={`mx-auto mt-12 w-64 rounded-lg border border-border ${shot.className}`}
        />
      ))}
      <p className="mt-10 text-sm text-muted">
        {tr(
          'Sem anúncios e sem rastreadores. Seus dados ficam na sua conta e você pode excluir tudo quando quiser.',
          'No ads and no trackers. Your data stays in your account and you can delete everything whenever you want.',
        )}
      </p>
    </main>
  );
}
