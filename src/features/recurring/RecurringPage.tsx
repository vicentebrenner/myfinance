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
import {
  useDeleteRecurring,
  useMarkPaid,
  useRecurringStatus,
  useUnmarkPaid,
  type RecurringStatusRow,
} from './api';
import { Commitments } from './Commitments';
import { EditRecurringForm } from './EditRecurringForm';
import { EndRecurringForm } from './EndRecurringForm';
import { MarkPaidForm } from './MarkPaidForm';
import { RecurringForm } from './RecurringForm';
import { RecurringRow } from './RecurringRow';
import { tr } from '../../lib/i18n';

type Kind = 'expense' | 'income';
type Mode = 'edit' | 'end' | 'delete';

const TEXTS = {
  expense: {
    title: tr('Gastos fixos', 'Fixed expenses'),
    add: tr('Novo fixo', 'New fixed'),
    dialog: tr('Novo gasto fixo', 'New fixed expense'),
    edit: tr('Editar gasto fixo', 'Edit fixed expense'),
    empty: tr('Nenhum gasto fixo neste mês.', 'No fixed expenses this month.'),
    saved: tr('Fixo salvo.', 'Fixed expense saved.'),
  },
  income: {
    title: tr('Receitas', 'Income'),
    add: tr('Nova receita', 'New income'),
    dialog: tr('Nova receita', 'New income'),
    edit: tr('Editar receita', 'Edit income'),
    empty: tr('Nenhuma receita neste mês.', 'No income this month.'),
    saved: tr('Receita salva.', 'Income saved.'),
  },
};

interface Group {
  name: string | undefined;
  rows: RecurringStatusRow[];
}

/**
 * Gastos agrupados pela ordem das categorias; receitas numa lista só.
 * O que não achar a categoria (ainda carregando ou com erro) vai para uma lista sem título no fim.
 */
function groupRows(rows: RecurringStatusRow[], categories: { id: string; name: string }[]) {
  const groups = categories
    .map((c): Group => ({ name: c.name, rows: rows.filter((r) => r.category_id === c.id) }))
    .filter((g) => g.rows.length > 0);
  const known = new Set(categories.map((c) => c.id));
  const rest = rows.filter((r) => !r.category_id || !known.has(r.category_id));
  return rest.length > 0 ? [...groups, { name: undefined, rows: rest }] : groups;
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
  const [editing, setEditing] = useState<{ row: RecurringStatusRow; mode: Mode }>();
  const remove = useDeleteRecurring();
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
          toast.show(tr('Pagamento desmarcado.', 'Payment unmarked.'), {
            label: tr('Desfazer', 'Undo'),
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
                {tr('Total do mês ', 'Month total ')}
                <strong>{formatBRL(total)}</strong>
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
                      month={month}
                      onOpen={() => setEditing({ row: r, mode: 'edit' })}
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

      {editing?.mode === 'edit' && (
        <Dialog title={texts.edit} onClose={() => setEditing(undefined)}>
          <EditRecurringForm
            row={editing.row}
            month={month}
            onDone={() => {
              setEditing(undefined);
              toast.show(tr('Alterações salvas.', 'Changes saved.'));
            }}
            onEnd={() => setEditing({ row: editing.row, mode: 'end' })}
            onDelete={() => {
              remove.reset();
              setEditing({ row: editing.row, mode: 'delete' });
            }}
          />
        </Dialog>
      )}

      {editing?.mode === 'end' && (
        <Dialog title={tr('Encerrar', 'End')} onClose={() => setEditing(undefined)}>
          <EndRecurringForm
            row={editing.row}
            month={month}
            onDone={() => {
              setEditing(undefined);
              toast.show(tr('Item encerrado.', 'Item ended.'));
            }}
          />
        </Dialog>
      )}

      {editing?.mode === 'delete' && (
        <Dialog
          title={tr('Apagar de todos os meses?', 'Delete from every month?')}
          onClose={() => setEditing(undefined)}
        >
          <div className="flex flex-col gap-4">
            <p>
              <strong>{editing.row.name}</strong>
              {tr(
                ' sai de todos os meses, com os valores e os pagamentos. Os meses passados vão mudar.',
                ' is removed from every month, with its amounts and payments. Past months will change.',
              )}
            </p>
            {remove.isError && <p className="text-sm text-danger">{errorMessage(remove.error)}</p>}
            <div className="flex gap-2 [&>*]:flex-1">
              <Button variant="secondary" onClick={() => setEditing(undefined)}>
                {tr('Cancelar', 'Cancel')}
              </Button>
              <Button
                variant="danger"
                busy={remove.isPending}
                onClick={() =>
                  remove.mutate(editing.row.id, {
                    onSuccess: () => {
                      setEditing(undefined);
                      toast.show(tr('Item apagado.', 'Item deleted.'));
                    },
                  })
                }
              >
                {tr('Apagar de todos os meses', 'Delete from every month')}
              </Button>
            </div>
          </div>
        </Dialog>
      )}

      {paying && (
        <Dialog title={tr('Marcar como pago', 'Mark as paid')} onClose={() => setPaying(undefined)}>
          <MarkPaidForm
            row={paying}
            month={month}
            onDone={() => {
              setPaying(undefined);
              toast.show(tr('Pagamento marcado.', 'Payment marked.'));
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
