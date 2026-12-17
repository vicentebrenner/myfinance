import { NavLink, Outlet } from 'react-router';
import { Logo } from '../../components/Logo';
import { ToastProvider } from '../../components/Toast';
import { ProfileThemeSync } from '../../features/profile/ProfileThemeSync';

const NAV = [
  { to: '/inicio', label: 'Início' },
  { to: '/mais', label: 'Mais' },
];

const linkClass = ({ isActive }: { isActive: boolean }) =>
  `rounded-md px-3 py-2 text-sm ${isActive ? 'bg-track font-medium text-text' : 'text-muted'}`;

export function AppLayout() {
  return (
    <ToastProvider>
      <div className="min-h-dvh bg-bg pb-16 text-text md:pb-0">
        <header className="flex items-center justify-between border-b border-border bg-surface px-5 py-3">
          <NavLink to="/inicio" aria-label="MyFinance, início">
            <Logo />
          </NavLink>
          <nav aria-label="Principal" className="hidden gap-1 md:flex">
            {NAV.map((item) => (
              <NavLink key={item.to} to={item.to} className={linkClass}>
                {item.label}
              </NavLink>
            ))}
          </nav>
        </header>
        <ProfileThemeSync />
        <Outlet />
        <nav
          aria-label="Principal"
          className="fixed inset-x-0 bottom-0 flex justify-around border-t border-border bg-surface py-2 md:hidden"
        >
          {NAV.map((item) => (
            <NavLink key={item.to} to={item.to} className={linkClass}>
              {item.label}
            </NavLink>
          ))}
        </nav>
      </div>
    </ToastProvider>
  );
}
