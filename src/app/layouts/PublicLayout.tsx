import { Link, Outlet } from 'react-router';
import { Logo } from '../../components/Logo';
import { useSession } from '../session';
import { ThemeToggle } from '../ThemeToggle';

export function PublicLayout() {
  const signedIn = !!useSession().session;
  return (
    <div className="flex min-h-dvh flex-col bg-bg text-text">
      <header className="flex items-center justify-between border-b border-border bg-surface px-5 py-3">
        <Link to="/" aria-label="MyFinance, página inicial">
          <Logo />
        </Link>
        <nav aria-label="Conta" className="flex items-center gap-2 text-sm">
          {signedIn ? (
            <Link
              to="/inicio"
              className="rounded-md bg-primary-btn px-3 py-1.5 font-medium text-on-primary"
            >
              Abrir o app
            </Link>
          ) : (
            <>
              <Link to="/entrar" className="rounded-md px-3 py-1.5 text-text">
                Entrar
              </Link>
              <Link
                to="/criar-conta"
                className="rounded-md bg-primary-btn px-3 py-1.5 font-medium text-on-primary"
              >
                Criar conta
              </Link>
            </>
          )}
        </nav>
      </header>
      <div className="flex-1">
        <Outlet />
      </div>
      <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-5 py-4 text-sm text-muted">
        <nav aria-label="Rodapé" className="flex gap-4">
          <Link to="/privacidade">Privacidade</Link>
          <Link to="/termos">Termos</Link>
          <a href="https://github.com/vicentebrenner/myfinance">GitHub</a>
        </nav>
        <ThemeToggle />
      </footer>
    </div>
  );
}
