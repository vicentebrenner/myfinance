import { Link, Outlet, useLocation } from 'react-router';
import { buttonClass } from '../../components/buttonClass';
import { Logo } from '../../components/Logo';
import { useTitle } from '../../components/useTitle';
import { tr } from '../../lib/i18n';
import { SITE } from '../basename';
import { useSession } from '../session';

// As páginas que podem aparecer no Google; as outras (erro, links de e-mail) ficam de fora.
const INDEXED = [
  '/',
  '/entrar',
  '/criar-conta',
  '/demonstracao',
  '/privacidade',
  '/termos',
  '/excluir-conta',
];

const TITLES: Record<string, string | undefined> = {
  '/': undefined,
  '/entrar': tr('Entrar', 'Sign in'),
  '/criar-conta': tr('Criar conta', 'Sign up'),
  '/demonstracao': tr('Demonstração', 'Demo'),
  '/redefinir-senha': tr('Nova senha', 'New password'),
  '/auth/callback': tr('Entrando', 'Signing in'),
  '/privacidade': tr('Política de Privacidade', 'Privacy Policy'),
  '/termos': tr('Termos de Uso', 'Terms of Use'),
  '/excluir-conta': tr('Excluir conta', 'Delete account'),
};

/** Páginas abertas: só o topo, sem rodapé. Entrar mostra só "Criar conta", e vice-versa. */
export function PublicLayout() {
  const signedIn = !!useSession().session;
  const { pathname } = useLocation();
  useTitle(pathname in TITLES ? TITLES[pathname] : tr('Página não encontrada', 'Page not found'));
  const legal = ['/privacidade', '/termos', '/excluir-conta'].includes(pathname);
  return (
    <div className="flex min-h-dvh flex-col bg-bg text-text">
      {INDEXED.includes(pathname) ? (
        <link rel="canonical" href={`${SITE}${pathname}`} />
      ) : (
        <meta name="robots" content="noindex" />
      )}
      <header className="edge-to-edge sticky top-0 z-20 border-b pt-[env(safe-area-inset-top)] border-border/70 bg-surface/80 backdrop-blur-xl">
        <div className="mx-auto flex min-h-16 max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-2 max-[380px]:px-3 sm:px-6">
          <Link
            to="/"
            aria-label={tr('MyFinance, página inicial', 'MyFinance, landing page')}
            className="shrink-0 py-1.5"
          >
            <Logo />
          </Link>
          <div className="flex flex-wrap items-center gap-2">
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
                      className={`${buttonClass(legal || pathname === '/criar-conta' ? 'primary' : 'plain')} max-sm:px-3! max-[380px]:px-2!`}
                    >
                      {tr('Entrar', 'Sign in')}
                    </Link>
                  )}
                  {pathname !== '/criar-conta' && !legal && (
                    <Link to="/criar-conta" className={`${buttonClass()} max-[380px]:px-3!`}>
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
