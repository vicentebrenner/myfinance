import { Link, Navigate } from 'react-router';
import { useSession } from '../app/session';
import { Logo } from '../components/Logo';
import homeDark from '../../docs/screenshots/inicio-escuro-celular.webp';
import homeLight from '../../docs/screenshots/inicio-claro-celular.webp';

const FEATURES = [
  {
    title: 'Veja quanto sobra no mês',
    text: 'Renda, gastos fixos e gastos do dia a dia num lugar só, com a sobra prevista sempre à vista.',
  },
  {
    title: 'Fixos e parcelados sob controle',
    text: 'Aluguel, internet, assinaturas e compras parceladas, com o que já foi pago e o que vence.',
  },
  {
    title: 'Orçamento por categoria',
    text: 'Defina um teto para mercado, lazer ou transporte e acompanhe antes de estourar.',
  },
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
        Controle simples das finanças pessoais: o que entra, o que sai e quanto sobra.
      </p>
      <div className="mt-6 flex flex-wrap gap-3">
        <Link
          to="/criar-conta"
          className="rounded-md bg-primary-btn px-4 py-2 font-medium text-on-primary"
        >
          Criar conta
        </Link>
        <Link
          to="/entrar"
          className="rounded-md border border-border bg-surface px-4 py-2 font-medium"
        >
          Entrar
        </Link>
        <Link
          to="/demonstracao"
          className="rounded-md border border-border bg-surface px-4 py-2 font-medium"
        >
          Testar sem conta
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
      <picture>
        <source srcSet={homeDark} media="(prefers-color-scheme: dark)" />
        <img
          src={homeLight}
          alt="Início do MyFinance no celular com dados fictícios: sobra prevista, orçamento do mês e vencimentos"
          width={375}
          height={812}
          loading="lazy"
          className="mx-auto mt-12 w-64 rounded-lg border border-border"
        />
      </picture>
      <p className="mt-10 text-sm text-muted">
        Sem anúncios e sem rastreadores. Seus dados ficam na sua conta e você pode excluir tudo
        quando quiser.
      </p>
    </main>
  );
}
