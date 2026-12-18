import { Link } from 'react-router';
import { Alert } from '../components/Alert';
import { Button } from '../components/Button';
import { QueryStatus } from '../components/QueryStatus';
import { useMarkRead, useNotifications } from '../features/notifications/api';
import { notificationText } from '../features/notifications/notificationText';
import { errorMessage } from '../lib/errors';

export function Notifications() {
  const notifications = useNotifications();
  const markRead = useMarkRead();
  const items = notifications.data ?? [];

  return (
    <main className="mx-auto flex max-w-3xl flex-col gap-5 px-5 py-8">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-semibold">Notificações</h1>
        {items.length > 1 && (
          <Button
            variant="secondary"
            busy={markRead.isPending}
            onClick={() => markRead.mutate(items.map((n) => n.key))}
          >
            Marcar todas como lidas
          </Button>
        )}
      </div>
      {markRead.isError && <Alert tone="error">{errorMessage(markRead.error)}</Alert>}
      <QueryStatus query={notifications}>
        {items.length === 0 ? (
          <p className="rounded-lg border border-border bg-surface p-5">Nada para avisar agora.</p>
        ) : (
          <ul
            aria-label="Notificações"
            className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-surface"
          >
            {items.map((n) => {
              const { title, detail, to } = notificationText(n);
              return (
                <li key={n.key} className="flex flex-wrap items-center justify-between gap-3 p-4">
                  <div>
                    <Link to={to} className="font-medium underline">
                      {title}
                    </Link>
                    <p className="text-sm text-muted">{detail}</p>
                  </div>
                  <button
                    type="button"
                    aria-label={`Marcar como lida: ${title}`}
                    disabled={markRead.isPending}
                    onClick={() => markRead.mutate([n.key])}
                    className="min-h-11 text-sm text-primary underline"
                  >
                    Marcar como lida
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </QueryStatus>
    </main>
  );
}
