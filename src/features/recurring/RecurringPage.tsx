import { useState } from 'react';
import { Button } from '../../components/Button';
import { Dialog } from '../../components/Dialog';
import { MonthPicker } from '../../components/MonthPicker';
import { QueryStatus } from '../../components/QueryStatus';
import { useMonthParam } from '../../components/useMonthParam';
import { useToast } from '../../components/useToast';
import { errorMessage } from '../../lib/errors';
import { formatBRL } from '../../lib/money';
import { useCategories } from '../categories/api';
import { useMarkPaid, useRecurringStatus, useUnmarkPaid, type RecurringStatusRow } from './api';
import { Commitments } from './Commitments';
import { MarkPaidForm } from './MarkPaidForm';
import { RecurringForm } from './RecurringForm';
import { RecurringRow } from './RecurringRow';

type Kind = 'expense' | 'income';

const TEXTS = {
  expense: {
    title: 'Gastos fixos',
    add: 'Novo fixo',
    dialog: 'Novo gasto fixo',
    empty: 'Nenhum gasto fixo neste mês.',
    saved: 'Fixo salvo.',
  },
  income: {
    title: 'Receitas',
    add: 'Nova receita',
    dialog: 'Nova receita',
    empty: 'Nenhuma receita neste mês.',
    saved: 'Receita salva.',
  },
};

interface Group {
  name: string | undefined;
  rows: RecurringStatusRow[];
}

/** Gastos agrupados pela ordem das categorias; receitas numa lista só. */
function groupRows(rows: RecurringStatusRow[], categories: { id: string; name: string }[]) {
  if (rows.every((r) => !r.category_id)) return [{ name: undefined, rows }];
  return categories
    .map((c): Group => ({ name: c.name, rows: rows.filter((r) => r.category_id === c.id) }))
    .filter((g) => g.rows.length > 0);
}

const listClass =
  'divide-y divide-border overflow-hidden rounded-lg border border-border bg-surface';

/** Tela de gastos fixos ou de receitas recorrentes do mês escolhido. */
export function RecurringPage({ kind }: { kind: Kind }) {
  const texts = TEXTS[kind];
  const [month, setMonth] = useMonthParam();
  const status = useRecurringStatus(month);
  const categories = useCategories();
  const [creating, setCreating] = useState(false);
  const [paying, setPaying] = useState<RecurringStatusRow>();
  const toast = useToast();
  const unmark = useUnmarkPaid();
  const markPaid = useMarkPaid();

  /** Desmarca na hora; o "Desfazer" marca de novo com a mesma data. */
  function unmarkWithUndo(row: RecurringStatusRow) {
    unmark.mutate(
      { item: row.id, month },
      {
        onError: (e) => toast.show(errorMessage(e)),
        onSuccess: () =>
          toast.show('Pagamento desmarcado.', {
            label: 'Desfazer',
            onAction: () =>
              markPaid.mutate(
                { p_item: row.id, p_month: month, p_paid_on: row.paid_on },
                { onError: (e) => toast.show(errorMessage(e)) },
              ),
          }),
      },
    );
  }
  const rows = (status.data ?? []).filter((r) => r.kind === kind);
  const total = rows.reduce((sum, r) => sum + r.amount_cents, 0);
  const groups = groupRows(rows, categories.data ?? []);

  return (
    <main className="mx-auto flex max-w-3xl flex-col gap-5 px-5 py-8">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-semibold">{texts.title}</h1>
        <MonthPicker month={month} onChange={setMonth} />
      </div>

      <QueryStatus query={status}>
        {rows.length === 0 ? (
          <div className="flex flex-col items-start gap-3 rounded-lg border border-border bg-surface p-5">
            <p>{texts.empty}</p>
            <Button onClick={() => setCreating(true)}>{texts.add}</Button>
          </div>
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-lg">
                Total do mês <strong>{formatBRL(total)}</strong>
              </p>
              <Button onClick={() => setCreating(true)}>{texts.add}</Button>
            </div>
            {groups.map((g) => (
              <section key={g.name ?? 'all'} className="flex flex-col gap-2">
                {g.name && <h2 className="text-sm font-medium text-muted">{g.name}</h2>}
                <ul aria-label={g.name ?? texts.title} className={listClass}>
                  {g.rows.map((r) => (
                    <RecurringRow
                      key={r.id}
                      row={r}
                      onPay={() => setPaying(r)}
                      onUnmark={() => unmarkWithUndo(r)}
                    />
                  ))}
                </ul>
              </section>
            ))}
          </>
        )}
      </QueryStatus>

      {kind === 'expense' && <Commitments month={month} />}

      {paying && (
        <Dialog title="Marcar como pago" onClose={() => setPaying(undefined)}>
          <MarkPaidForm
            row={paying}
            month={month}
            onDone={() => {
              setPaying(undefined);
              toast.show('Pagamento marcado.');
            }}
          />
        </Dialog>
      )}

      {creating && (
        <Dialog title={texts.dialog} onClose={() => setCreating(false)}>
          <RecurringForm
            kind={kind}
            month={month}
            onDone={() => {
              setCreating(false);
              toast.show(texts.saved);
            }}
          />
        </Dialog>
      )}
    </main>
  );
}
