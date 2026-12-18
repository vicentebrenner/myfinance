import { NavLink } from 'react-router';
import { useNotifications } from './api';
import { tr } from '../../lib/i18n';

export function NotificationBell() {
  const count = useNotifications().data?.length ?? 0;
  return (
    <NavLink
      to="/notificacoes"
      aria-label={
        count > 0
          ? tr(`Notificações, ${count}`, `Notifications, ${count}`)
          : tr('Notificações', 'Notifications')
      }
      className={({ isActive }) =>
        `relative flex size-11 items-center justify-center rounded-md ${isActive ? 'bg-track text-text' : 'text-muted'}`
      }
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        className="size-6"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M6 10a6 6 0 0 1 12 0c0 5 2 6 2 7H4c0-1 2-2 2-7Z" />
        <path d="M10 20a2 2 0 0 0 4 0" />
      </svg>
      {count > 0 && (
        <span className="absolute right-0.5 top-0.5 min-w-5 rounded-full bg-danger-btn px-1 text-center text-xs font-medium leading-5 text-on-primary">
          {count > 9 ? '9+' : count}
        </span>
      )}
    </NavLink>
  );
}
