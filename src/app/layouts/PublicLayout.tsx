import { Link, Outlet, useLocation } from 'react-router';
import { buttonClass } from '../../components/buttonClass';
import { Logo } from '../../components/Logo';
import { LangToggle } from '../../features/profile/LangToggle';
import { tr } from '../../lib/i18n';
import { BASENAME } from '../basename';
import { useSession } from '../session';

// As páginas que podem aparecer no Google; as outras (erro, links de e-mail) ficam de fora.
const INDEXED = ['/', '/entrar', '/criar-conta', '/demonstracao', '/privacidade', '/termos'];

/** Páginas abertas: só o topo, sem rodapé. Entrar mostra só "Criar conta", e vice-versa. */
export function PublicLayout() {
  const signedIn = !!useSession().session;
  const { pathname } = useLocation();
  const legal = pathname === '/privacidade' || pathname === '/termos';
  return (
    <div className="flex min-h-dvh flex-col bg-bg text-text">
      {INDEXED.includes(pathname) ? (
        <link rel="canonical" href={`https://vicentebrenner.com${BASENAME}${pathname}`} />
      ) : (
        <meta name="robots" content="noindex" />
      )}
      <header className="sticky top-0 z-20 border-b border-border/70 bg-surface/80 backdrop-blur-xl">
        <div className="mx-auto flex min-h-16 max-w-6xl flex-wrap items-center justify-between gap-x-2 gap-y-2 px-4 py-2 sm:px-6">
          <Link to="/" aria-label={tr('MyFinance, página inicial', 'MyFinance, landing page')}>
            <Logo />
          </Link>
          <div className="flex flex-wrap items-center gap-2">
            {legal && <LangToggle />}
            <nav aria-label={tr('Conta', 'Account')} className="flex items-center gap-1 sm:gap-2">
              {signedIn ? (
                <Link to="/inicio" className={buttonClass()}>
                  {tr('Abrir o app', 'Open the app')}
                </Link>
              ) : (
                <>
                  {pathname !== '/entrar' && (
                    <Link
                      to="/entrar"
                      className={`${buttonClass(legal || pathname === '/criar-conta' ? 'primary' : 'plain')} max-sm:px-3!`}
                    >
                      {tr('Entrar', 'Sign in')}
                    </Link>
                  )}
                  {pathname !== '/criar-conta' && !legal && (
                    <Link to="/criar-conta" className={buttonClass()}>
                      {tr('Criar conta', 'Sign up')}
                    </Link>
                  )}
                </>
              )}
            </nav>
          </div>
        </div>
      </header>
      <div className="flex flex-1 flex-col">
        <Outlet />
      </div>
    </div>
  );
}
