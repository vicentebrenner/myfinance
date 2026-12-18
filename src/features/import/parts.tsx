import type { ReactNode } from 'react';
import { Button } from '../../components/Button';
import { Icon } from '../../components/Icon';
import { tr } from '../../lib/i18n';
import { formatMoney } from '../../lib/money';

const PREVIEW = 50;

export interface PreviewItem {
  key: string;
  title: string;
  detail: string;
  kind: string;
  cents: number;
  skipped: boolean;
}

export function Preview({ items }: { items: PreviewItem[] }) {
  return (
    <>
      <ul
        aria-label={tr('Prévia', 'Preview')}
        tabIndex={0}
        className="max-h-72 divide-y divide-border/70 overflow-y-auto rounded-2xl bg-fill/60 px-4"
      >
        {items.slice(0, PREVIEW).map((r) => (
          <li key={r.key} className="flex items-center justify-between gap-3 py-2 text-sm">
            <span className="min-w-0">
              <span className={`block truncate font-medium ${r.skipped ? 'line-through' : ''}`}>
                {r.title}
              </span>
              <span className="block text-muted">{r.detail}</span>
            </span>
            <span
              className={`shrink-0 font-semibold tabular-nums ${r.kind === 'income' ? 'text-primary' : ''}`}
            >
              {r.kind === 'income' ? '+' : '−'}
              {formatMoney(r.cents)}
            </span>
          </li>
        ))}
      </ul>
      {items.length > PREVIEW && (
        <p className="text-sm text-muted">
          {tr(
            `Mostrando as primeiras ${PREVIEW} linhas de ${items.length}.`,
            `Showing the first ${PREVIEW} rows of ${items.length}.`,
          )}
        </p>
      )}
    </>
  );
}

export function Finished({
  count,
  text,
  busy,
  onUndo,
  children,
}: {
  count: number;
  text: string;
  busy: boolean;
  onUndo: () => void;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-3 py-4 text-center">
      <span className="flex size-16 items-center justify-center rounded-full bg-primary-soft text-primary">
        <Icon name="check" className="size-8" />
      </span>
      <p role="status" className="text-lg font-semibold">
        {tr(`Importação concluída: ${count}`, `Import finished: ${count}`)}
      </p>
      <p className="text-sm text-muted">{text}</p>
      <div className="flex flex-wrap justify-center gap-2">
        <Button variant="secondary" busy={busy} onClick={onUndo}>
          {tr('Desfazer importação', 'Undo import')}
        </Button>
        {children}
      </div>
    </div>
  );
}
