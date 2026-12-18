import { Button } from '../../components/Button';
import { Icon } from '../../components/Icon';
import { formatDate } from '../../lib/dates';
import { errorMessage } from '../../lib/errors';
import { tr } from '../../lib/i18n';
import type { Backup, Restored } from './backup';
import { useRestoreBackup } from './api';
import type { OnFailure } from './helpers';

const LABELS: Record<keyof Restored, string> = {
  transactions: tr('Lançamentos', 'Transactions'),
  recurring: tr('Fixos e receitas', 'Fixed expenses and income'),
  goals: tr('Caixinhas', 'Goals'),
  budgets: tr('Limites de orçamento', 'Budget limits'),
  closings: tr('Meses fechados', 'Closed months'),
};
const KEYS = Object.keys(LABELS) as (keyof Restored)[];

function Counts({ counts }: { counts: Restored }) {
  return (
    <dl className="divide-y divide-border/70 rounded-2xl bg-fill/60 px-4">
      {KEYS.map((key) => (
        <div key={key} className="flex justify-between gap-3 py-2.5 text-sm">
          <dt>{LABELS[key]}</dt>
          <dd className="font-semibold tabular-nums">{counts[key]}</dd>
        </div>
      ))}
    </dl>
  );
}

export function RestoreReview({
  backup,
  onFailure,
  onDone,
}: {
  backup: Backup;
  onFailure: OnFailure;
  onDone: (restored: Restored) => void;
}) {
  const run = useRestoreBackup();
  return (
    <>
      <p className="text-lg font-semibold">
        {backup.day
          ? tr(`Backup de ${formatDate(backup.day)}`, `Backup from ${formatDate(backup.day)}`)
          : 'Backup'}
      </p>
      <Counts counts={backup.counts} />
      <p className="text-sm text-muted">
        {tr(
          'Só entra o que falta. O que já está na conta não muda nem duplica. Não dá para desfazer.',
          'Only what is missing comes in. What is already in your account does not change or repeat. This cannot be undone.',
        )}
      </p>
      <Button
        busy={run.isPending}
        onClick={() => {
          onFailure(undefined);
          run.mutate(backup.data, {
            onSuccess: onDone,
            onError: (e) => onFailure(errorMessage(e)),
          });
        }}
      >
        {tr('Restaurar', 'Restore')}
      </Button>
    </>
  );
}

export function RestoreDone({ restored, onClose }: { restored: Restored; onClose: () => void }) {
  const nothing = KEYS.every((key) => restored[key] === 0);
  return (
    <>
      <div className="flex flex-col items-center gap-3 pt-2 text-center">
        <span className="flex size-16 items-center justify-center rounded-full bg-primary-soft text-primary">
          <Icon name="check" className="size-8" />
        </span>
        <p role="status" className="text-lg font-semibold">
          {nothing
            ? tr('Sua conta já tinha tudo', 'Your account already had everything')
            : tr('Backup restaurado', 'Backup restored')}
        </p>
      </div>
      {!nothing && <Counts counts={restored} />}
      <Button onClick={onClose}>{tr('Pronto', 'Done')}</Button>
    </>
  );
}
