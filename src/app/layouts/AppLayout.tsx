import { NavLink, Outlet } from 'react-router';
import { Logo } from '../../components/Logo';
import { ToastProvider } from '../../components/Toast';
import { DemoBanner } from '../../features/demo/DemoBanner';
import { NotificationBell } from '../../features/notifications/NotificationBell';
import { ProfileThemeSync } from '../../features/profile/ProfileThemeSync';
import { LaunchProvider } from '../../features/transactions/LaunchDialog';
import { useLaunch } from '../../features/transactions/useLaunch';

const NAV_START = [
  { to: '/inicio', label: 'Início' },
  { to: '/lancamentos', label: 'Lançamentos' },
];
const NAV_END = [
  { to: '/caixinhas', label: 'Caixinhas' },
  { to: '/mais', label: 'Mais' },
];

const linkClass = ({ isActive }: { isActive: boolean }) =>
  `flex min-h-11 items-center rounded-md px-3 text-sm ${isActive ? 'bg-track font-medium text-text' : 'text-muted'}`;

function Links({ items }: { items: typeof NAV_START }) {
  return items.map((item) => (
    <NavLink key={item.to} to={item.to} className={linkClass}>
      {item.label}
    </NavLink>
  ));
}

function LaunchButton() {
  const launch = useLaunch();
  return (
    <button
      type="button"
      aria-label="Lançar"
      onClick={() => launch.open()}
      className="flex size-11 items-center justify-center rounded-full bg-primary-btn text-2xl text-on-primary"
    >
      +
    </button>
  );
}

function Nav({ className }: { className: string }) {
  return (
    <nav aria-label="Principal" className={className}>
      <Links items={NAV_START} />
      <LaunchButton />
      <Links items={NAV_END} />
    </nav>
  );
}

export function AppLayout() {
  return (
    <ToastProvider>
      <LaunchProvider>
        <div className="min-h-dvh bg-bg pb-20 text-text md:pb-0">
          <DemoBanner />
          <header className="flex items-center justify-between border-b border-border bg-surface px-5 py-3">
            <NavLink to="/inicio" aria-label="MyFinance, início">
              <Logo />
            </NavLink>
            <div className="flex items-center gap-1">
              <Nav className="hidden items-center gap-1 md:flex" />
              <NotificationBell />
            </div>
          </header>
          <ProfileThemeSync />
          <Outlet />
          <Nav className="fixed inset-x-0 bottom-0 flex items-center justify-around border-t border-border bg-surface py-2 md:hidden" />
        </div>
      </LaunchProvider>
    </ToastProvider>
  );
}
