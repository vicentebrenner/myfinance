import { Link, Outlet } from 'react-router';
import { Logo } from '../../components/Logo';
import { LangToggle } from '../../features/profile/LangToggle';
import { useSession } from '../session';
import { ThemeToggle } from '../ThemeToggle';
import { tr } from '../../lib/i18n';

export function PublicLayout() {
  const signedIn = !!useSession().session;
  return (
    <div className="flex min-h-dvh flex-col bg-bg text-text">
      <header className="flex items-center justify-between border-b border-border bg-surface px-5 py-3">
        <Link to="/" aria-label={tr('MyFinance, página inicial', 'MyFinance, landing page')}>
          <Logo />
        </Link>
        <nav aria-label={tr('Conta', 'Account')} className="flex items-center gap-2 text-sm">
          {signedIn ? (
            <Link
              to="/inicio"
              className="rounded-md bg-primary-btn px-3 py-1.5 font-medium text-on-primary"
            >
              {tr('Abrir o app', 'Open the app')}
            </Link>
          ) : (
            <>
              <Link to="/entrar" className="rounded-md px-3 py-1.5 text-text">
                {tr('Entrar', 'Sign in')}
              </Link>
              <Link
                to="/criar-conta"
                className="rounded-md bg-primary-btn px-3 py-1.5 font-medium text-on-primary"
              >
                {tr('Criar conta', 'Sign up')}
              </Link>
            </>
          )}
        </nav>
      </header>
      <div className="flex-1">
        <Outlet />
      </div>
      <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-5 py-4 text-sm text-muted">
        <nav aria-label={tr('Rodapé', 'Footer')} className="flex gap-4">
          <Link to="/privacidade">{tr('Privacidade', 'Privacy')}</Link>
          <Link to="/termos">{tr('Termos', 'Terms')}</Link>
          <a href="https://github.com/vicentebrenner/myfinance">GitHub</a>
        </nav>
        <div className="flex flex-wrap gap-3">
          <LangToggle />
          <ThemeToggle />
        </div>
      </footer>
    </div>
  );
}
