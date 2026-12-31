import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { useSession } from '../../app/session';
import { Alert } from '../../components/Alert';
import { Button } from '../../components/Button';
import { EmptyState } from '../../components/EmptyState';
import { Icon, type IconName } from '../../components/Icon';
import { IconButton } from '../../components/IconButton';
import { QueryStatus } from '../../components/QueryStatus';
import { usePopover } from '../../components/usePopover';
import { errorMessage } from '../../lib/errors';
import { tr } from '../../lib/i18n';
import { useProfile, useUpdateProfile } from '../profile/useProfile';
import { useMarkRead, useNotifications } from './api';
import { pendingNews } from './news';
import { notificationText, type Notification } from './notificationText';

const LOOK: Record<Notification['kind'], { icon: IconName; tone: string }> = {
  late: { icon: 'clock', tone: 'bg-danger-soft text-danger' },
  due: { icon: 'calendar', tone: 'bg-alert-soft text-alert-text' },
  card_late: { icon: 'card', tone: 'bg-danger-soft text-danger' },
  card_due: { icon: 'card', tone: 'bg-alert-soft text-alert-text' },
  budget_over: { icon: 'plan', tone: 'bg-danger-soft text-danger' },
  budget_80: { icon: 'plan', tone: 'bg-alert-soft text-alert-text' },
  goal_behind: { icon: 'piggy', tone: 'bg-alert-soft text-alert-text' },
  goal_reached: { icon: 'piggy', tone: 'bg-primary-soft text-primary' },
  yearly: { icon: 'repeat', tone: 'bg-alert-soft text-alert-text' },
  review: { icon: 'repeat', tone: 'bg-alert-soft text-alert-text' },
  warranty: { icon: 'shield', tone: 'bg-alert-soft text-alert-text' },
  closing: { icon: 'flag', tone: 'bg-fill text-text' },
};

function Row({
  icon,
  tone,
  title,
  detail,
  to,
  busy,
  onOpen,
  onDismiss,
}: {
  icon: IconName;
  tone: string;
  title: string;
  detail: string;
  to: string;
  busy: boolean;
  onOpen: () => void;
  onDismiss: () => void;
}) {
  return (
    <li className="flex items-center gap-1 rounded-2xl hover:bg-fill">
      <Link to={to} onClick={onOpen} className="flex min-w-0 flex-1 items-center gap-3 p-2.5">
        <span className={`flex size-10 shrink-0 items-center justify-center rounded-xl ${tone}`}>
          <Icon name={icon} />
        </span>
        <span className="min-w-0">
          <span className="block text-sm font-semibold">{title}</span>
          <span className="block text-sm text-muted">{detail}</span>
        </span>
      </Link>
      <IconButton
        icon="close"
        label={tr(`Marcar como lida: ${title}`, `Mark as read: ${title}`)}
        disabled={busy}
        onClick={onDismiss}
      />
    </li>
  );
}

/** Sino do menu: abre os avisos num painel (folha de baixo no celular). Aviso lido não volta. */
export function NotificationBell() {
  const user = useSession().session?.user;
  const query = useNotifications();
  const markRead = useMarkRead();
  const profile = useProfile().data;
  const update = useUpdateProfile();
  const [params, setParams] = useSearchParams();
  // `?avisos`: endereço antigo da página de notificações.
  const [open, setOpen] = useState(() => params.has('avisos'));
  const root = usePopover<HTMLDivElement>(open, close);

  const news = pendingNews(user, profile?.news_seen);
  const items = query.data ?? [];
  const count = items.length + (news ? 1 : 0);
  const busy = markRead.isPending || update.isPending;
  const failure = markRead.error ?? update.error;
  const title = tr('Notificações', 'Notifications');

  function close() {
    setOpen(false);
    if (!params.has('avisos')) return;
    params.delete('avisos');
    setParams(params, { replace: true });
  }

  function readAll() {
    if (items.length > 0) markRead.mutate(items.map((n) => n.key));
    if (news) update.mutate({ news_seen: news.id });
  }

  return (
    <div ref={root} className="relative">
      <button
        type="button"
        aria-label={count > 0 ? `${title}, ${count}` : title}
        title={title}
        aria-expanded={open}
        onClick={() => (open ? close() : setOpen(true))}
        className={`relative flex size-11 items-center justify-center rounded-full transition-colors ${open ? 'bg-primary-soft text-primary' : 'text-muted hover:bg-fill hover:text-text'}`}
      >
        <Icon name="bell" className="size-6" />
        {count > 0 && (
          <span className="absolute top-0.5 right-0.5 min-w-5 rounded-full bg-danger-btn px-1 text-center text-xs leading-5 font-semibold text-on-primary">
            {count > 9 ? '9+' : count}
          </span>
        )}
      </button>
      {open && (
        <section
          aria-label={title}
          className="fixed inset-x-0 bottom-0 z-40 max-h-[80dvh] animate-sheet overflow-y-auto rounded-t-3xl bg-surface p-4 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-float ring-1 ring-border md:absolute md:inset-x-auto md:top-full md:right-0 md:bottom-auto md:mt-2 md:w-96 md:animate-pop md:rounded-3xl"
        >
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-lg font-semibold">{title}</h2>
            <IconButton
              icon="close"
              label={tr('Fechar', 'Close')}
              onClick={close}
              className="bg-fill"
            />
          </div>
          {failure && <Alert tone="error">{errorMessage(failure)}</Alert>}
          <QueryStatus query={query}>
            {count === 0 ? (
              <EmptyState compact icon="bell" title={tr('Tudo em dia', "You're all caught up")} />
            ) : (
              <>
                <ul aria-label={title} className="flex flex-col gap-1">
                  {items.map((n) => (
                    <Row
                      key={n.key}
                      {...LOOK[n.kind]}
                      {...notificationText(n)}
                      busy={busy}
                      onOpen={close}
                      onDismiss={() => markRead.mutate([n.key])}
                    />
                  ))}
                  {news && (
                    <Row
                      icon={news.icon}
                      tone="bg-fill text-text"
                      title={news.title}
                      detail={news.detail}
                      to={news.to}
                      busy={busy}
                      onOpen={() => {
                        update.mutate({ news_seen: news.id });
                        close();
                      }}
                      onDismiss={() => update.mutate({ news_seen: news.id })}
                    />
                  )}
                </ul>
                <Button variant="plain" className="mt-2 w-full" busy={busy} onClick={readAll}>
                  {tr('Marcar todas como lidas', 'Mark all as read')}
                </Button>
              </>
            )}
          </QueryStatus>
        </section>
      )}
    </div>
  );
}
