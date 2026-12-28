import { useEffect } from 'react';
import { NavLink, Outlet } from 'react-router';
import { Icon, type IconName } from '../../components/Icon';
import { Logo } from '../../components/Logo';
import { ToastProvider } from '../../components/Toast';
import { DemoNotice } from '../../features/demo/DemoNotice';
import { prepareSharing } from '../../features/import/shared';
import { NotificationBell } from '../../features/notifications/NotificationBell';
import { ProfileThemeSync } from '../../features/profile/ProfileThemeSync';
import { LaunchProvider } from '../../features/transactions/LaunchDialog';
import { useLaunch } from '../../features/transactions/useLaunch';
import { tr } from '../../lib/i18n';

interface NavItem {
  to: string;
  icon: IconName;
  label: string;
}

const NAV_START: NavItem[] = [
  { to: '/inicio', icon: 'home', label: tr('Início', 'Home') },
  { to: '/lancamentos', icon: 'list', label: tr('Lançamentos', 'Transactions') },
];
const NAV_END: NavItem[] = [
  { to: '/caixinhas', icon: 'piggy', label: tr('Caixinhas', 'Goals') },
  { to: '/planejamento', icon: 'plan', label: tr('Planejamento', 'Planning') },
];

/** Nome que aparece embaixo do ícone ao passar o mouse ou chegar pelo teclado. */
function Tip({ children, end = false }: { children: string; end?: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={`pointer-events-none absolute top-full z-30 mt-1 hidden rounded-lg md:block ${end ? 'right-0' : 'left-1/2 -translate-x-1/2'} bg-text px-2.5 py-1 text-xs font-medium whitespace-nowrap text-bg opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100`}
    >
      {children}
    </span>
  );
}

const iconLink = ({ isActive }: { isActive: boolean }) =>
  `group relative flex size-11 items-center justify-center rounded-full transition-colors ${isActive ? 'bg-primary-soft text-primary' : 'text-muted hover:bg-fill hover:text-text'}`;

function IconLinks({ items }: { items: NavItem[] }) {
  return items.map((item) => (
    <NavLink key={item.to} to={item.to} aria-label={item.label} className={iconLink}>
      <Icon name={item.icon} className="size-6" />
      <Tip>{item.label}</Tip>
    </NavLink>
  ));
}

function TabLinks({ items }: { items: NavItem[] }) {
  return items.map((item) => (
    <NavLink
      key={item.to}
      to={item.to}
      className={({ isActive }) =>
        `flex min-h-13 min-w-0 flex-1 flex-col items-center justify-center gap-px py-0.5 text-[0.6875rem] font-medium max-[350px]:text-[0.625rem] ${isActive ? 'text-primary' : 'text-muted'}`
      }
    >
      {({ isActive }) => (
        <>
          <span
            className={`flex size-9 items-center justify-center rounded-full ${isActive ? 'bg-fill' : ''}`}
          >
            <Icon name={item.icon} className="size-6" />
          </span>
          <span className="max-w-full truncate">{item.label}</span>
        </>
      )}
    </NavLink>
  ));
}

function LaunchButton({ tip = false }: { tip?: boolean }) {
  const launch = useLaunch();
  return (
    <button
      type="button"
      aria-label={tr('Lançar', 'Add')}
      onClick={() => launch.open()}
      className="group relative mx-1 flex size-12 max-[350px]:mx-0 shrink-0 items-center justify-center rounded-full bg-primary-btn text-on-primary shadow-card transition hover:brightness-110 active:scale-95"
    >
      <Icon name="plus" className="size-6" />
      {tip && <Tip>{tr('Lançar', 'Add')}</Tip>}
    </button>
  );
}

export function AppLayout() {
  const navLabel = tr('Principal', 'Main');
  useEffect(() => void prepareSharing().catch(() => undefined), []);
  return (
    <ToastProvider>
      <LaunchProvider>
        <div className="min-h-dvh bg-bg pb-[calc(5.5rem+env(safe-area-inset-bottom))] text-text md:pb-0">
          {/* Desfoque no ::before: no próprio header, ele prenderia o painel de avisos (fixed) aqui dentro. */}
          <header className="edge-to-edge sticky top-0 z-30 border-b pt-[env(safe-area-inset-top)] border-border/70 before:absolute before:inset-0 before:-z-10 before:bg-surface/80 before:backdrop-blur-xl">
            <div className="mx-auto flex min-h-16 max-w-6xl items-center justify-between px-4 max-[350px]:px-3 sm:px-6">
              <NavLink
                to="/inicio"
                aria-label={tr('MyFinance, início', 'MyFinance, home')}
                className="shrink-0 py-1.5"
              >
                <Logo />
              </NavLink>
              <div className="flex items-center gap-1">
                <nav aria-label={navLabel} className="hidden items-center gap-1 md:flex">
                  <IconLinks items={NAV_START} />
                  <LaunchButton tip />
                  <IconLinks items={NAV_END} />
                </nav>
                <DemoNotice />
                <NotificationBell />
                <NavLink
                  to="/configuracoes"
                  aria-label={tr('Configurações', 'Settings')}
                  className={iconLink}
                >
                  <Icon name="gear" className="size-6" />
                  <Tip end>{tr('Configurações', 'Settings')}</Tip>
                </NavLink>
              </div>
            </div>
          </header>
          <ProfileThemeSync />
          <Outlet />
          <nav
            aria-label={navLabel}
            className="fixed inset-x-0 bottom-0 z-20 flex items-center border-t border-border/70 bg-surface/85 px-1 pt-1 pb-[max(0.25rem,env(safe-area-inset-bottom))] backdrop-blur-xl md:hidden"
          >
            <TabLinks items={NAV_START} />
            <LaunchButton />
            <TabLinks items={NAV_END} />
          </nav>
        </div>
      </LaunchProvider>
    </ToastProvider>
  );
}
