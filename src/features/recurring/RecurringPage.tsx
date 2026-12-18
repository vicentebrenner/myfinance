import { useState } from 'react';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { Ring } from '../../components/charts';
import { Dialog } from '../../components/Dialog';
import { EmptyState } from '../../components/EmptyState';
import { MonthPicker } from '../../components/MonthPicker';
import { Page } from '../../components/Page';
import { ProgressBar } from '../../components/ProgressBar';
import { QueryStatus } from '../../components/QueryStatus';
import { useMonthParam } from '../../components/useMonthParam';
import { useToast } from '../../components/useToast';
import { todaySP } from '../../lib/dates';
import { errorMessage } from '../../lib/errors';
import { tr } from '../../lib/i18n';
import { formatMoney } from '../../lib/money';
import { useCategoryMap } from '../categories/api';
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

type Kind = 'expense' | 'income';
type Mode = 'edit' | 'end' | 'delete' | 'pay';

const TEXTS = {
  expense: {
    title: tr('Gastos fixos', 'Fixed expenses'),
    description: tr(
      'Contas que se repetem todo mês, como aluguel e internet.',
      'Bills that repeat every month, like rent and internet.',
    ),
    add: tr('Novo fixo', 'New fixed expense'),
    dialog: tr('Novo gasto fixo', 'New fixed expense'),
    edit: tr('Editar gasto fixo', 'Edit fixed expense'),
    empty: tr('Nenhum gasto fixo neste mês.', 'No fixed expenses this month.'),
    saved: tr('Fixo salvo.', 'Fixed expense saved.'),
    marked: tr('Pagamento marcado.', 'Payment marked.'),
    unmarked: tr('Pagamento desmarcado.', 'Payment unmarked.'),
    done: tr('Já pago', 'Paid'),
    missing: tr('Falta pagar', 'Left to pay'),
    groups: {
      late: tr('Atrasados', 'Late'),
      pending: tr('Próximos', 'Coming up'),
      paid: tr('Pagos', 'Paid'),
    },
    ideas: [tr('Aluguel', 'Rent'), 'Internet', tr('Celular', 'Phone'), 'Streaming'],
  },
  income: {
    title: tr('Renda mensal', 'Monthly income'),
    description: tr(
      'Dinheiro que entra todo mês, como salário.',
      'Money that comes in every month, like your salary.',
    ),
    add: tr('Nova renda', 'New income'),
    dialog: tr('Nova renda', 'New income'),
    edit: tr('Editar renda', 'Edit income'),
    empty: tr('Nenhuma renda neste mês.', 'No income this month.'),
    saved: tr('Renda salva.', 'Income saved.'),
    marked: tr('Marcada como recebida.', 'Marked as received.'),
    unmarked: tr('Recebimento desmarcado.', 'Unmarked.'),
    done: tr('Já recebido', 'Received'),
    missing: tr('Falta receber', 'Still to come'),
    groups: {
      late: tr('Atrasadas', 'Late'),
      pending: tr('A receber', 'Coming up'),
      paid: tr('Recebidas', 'Received'),
    },
    ideas: [
      tr('Salário', 'Salary'),
      tr('Freela', 'Freelance'),
      tr('Aluguel recebido', 'Rent received'),
    ],
  },
};

const GROUPS = ['late', 'pending', 'paid'] as const;
const sum = (rows: RecurringStatusRow[]) => rows.reduce((total, r) => total + r.amount_cents, 0);

/** Tela de gastos fixos ou de renda do mês escolhido. */
export function RecurringPage({ kind }: { kind: Kind }) {
  const texts = TEXTS[kind];
  const [month, setMonth] = useMonthParam();
  const status = useRecurringStatus(month);
  const categories = useCategoryMap();
  const [creating, setCreating] = useState<{ name?: string }>();
  const [open, setOpen] = useState<{ row: RecurringStatusRow; mode: Mode }>();
  const remove = useDeleteRecurring();
  const toast = useToast();
  const unmark = useUnmarkPaid();
  const markPaid = useMarkPaid();
  const close = () => setOpen(undefined);
  const onError = (e: unknown) => toast.show(errorMessage(e));

  /** Um toque marca com a data de hoje; outro desmarca. O aviso deixa corrigir valor e data. */
  function toggle(row: RecurringStatusRow) {
    if (row.status === 'paid') {
      unmark.mutate(
        { item: row.id, month },
        {
          onError,
          onSuccess: () =>
            toast.show(texts.unmarked, {
              label: tr('Desfazer', 'Undo'),
              onAction: () =>
                markPaid.mutate(
                  { p_item: row.id, p_month: month, p_paid_on: row.paid_on },
                  { onError },
                ),
            }),
        },
      );
      return;
    }
    markPaid.mutate(
      { p_item: row.id, p_month: month, p_paid_on: todaySP() },
      {
        onError,
        onSuccess: () =>
          toast.show(texts.marked, {
            label: tr('Mudar valor ou data', 'Change amount or date'),
            onAction: () => setOpen({ row, mode: 'pay' }),
          }),
      },
    );
  }

  const all = status.data ?? [];
  const rows = all
    .filter((r) => r.kind === kind)
    .sort((a, b) => a.due_on.localeCompare(b.due_on) || a.name.localeCompare(b.name));
  const total = sum(rows);
  const done = sum(rows.filter((r) => r.status === 'paid'));
  const fixed = sum(all.filter((r) => r.kind === 'expense'));
  const committed = total > 0 ? Math.round((fixed / total) * 100) : 0;
  const busy = markPaid.isPending || unmark.isPending;

  return (
    <Page
      title={texts.title}
      description={texts.description}
      back={{ to: '/planejamento', label: tr('Voltar para Planejamento', 'Back to Planning') }}
      actions={
        <>
          <MonthPicker month={month} onChange={setMonth} />
          {rows.length > 0 && (
            <Button icon="plus" className="max-sm:px-3.5!" onClick={() => setCreating({})}>
              <span className="max-sm:sr-only">{texts.add}</span>
            </Button>
          )}
        </>
      }
    >
      <QueryStatus query={status}>
        {rows.length === 0 ? (
          <Card>
            <EmptyState icon={kind === 'income' ? 'wallet' : 'repeat'} title={texts.empty}>
              <Button icon="plus" onClick={() => setCreating({})}>
                {texts.add}
              </Button>
              <div className="mt-2 flex w-full flex-wrap justify-center gap-2">
                {texts.ideas.map((name) => (
                  <Button
                    key={name}
                    small
                    variant="secondary"
                    onClick={() => setCreating({ name })}
                  >
                    {name}
                  </Button>
                ))}
              </div>
            </EmptyState>
          </Card>
        ) : (
          <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
            <div className="flex min-w-0 flex-col gap-5 lg:order-2">
              <Card aria-labelledby="total-title">
                <h2 id="total-title" className="text-sm font-medium text-muted">
                  {tr('Total do mês', 'Month total')}
                </h2>
                <p className="text-[2.5rem] leading-tight font-bold tracking-tight tabular-nums">
                  {formatMoney(total)}
                </p>
                <div className="mt-4 mb-2">
                  <ProgressBar label={texts.done} value={done} max={Math.max(total, 1)} />
                </div>
                <dl className="flex justify-between gap-4 text-sm">
                  <div>
                    <dt className="text-muted">{texts.done}</dt>
                    <dd className="font-semibold tabular-nums">{formatMoney(done)}</dd>
                  </div>
                  <div className="text-right">
                    <dt className="text-muted">{texts.missing}</dt>
                    <dd className="font-semibold tabular-nums">{formatMoney(total - done)}</dd>
                  </div>
                </dl>
              </Card>
              {kind === 'expense' ? (
                <Commitments month={month} />
              ) : (
                <Card
                  aria-label={tr('Renda comprometida', 'Committed income')}
                  className="flex items-center gap-4"
                >
                  <Ring
                    percent={committed}
                    label={tr('Renda comprometida com fixos', 'Income committed to fixed expenses')}
                    className={committed > 100 ? 'stroke-danger' : 'stroke-cat-blue'}
                  >
                    <span className="text-sm font-bold tabular-nums">{committed}%</span>
                  </Ring>
                  <p className="text-sm text-muted">
                    {tr(
                      `da sua renda já está comprometida com gastos fixos (${formatMoney(fixed)}).`,
                      `of your income already goes to fixed expenses (${formatMoney(fixed)}).`,
                    )}
                  </p>
                </Card>
              )}
            </div>
            <div className="flex min-w-0 flex-col gap-5">
              {GROUPS.map((g) => {
                // O banco não dá estado à renda que ainda não entrou.
                const ofGroup = rows.filter((r) => (r.status ?? 'pending') === g);
                if (ofGroup.length === 0) return null;
                return (
                  <section key={g} aria-labelledby={`group-${g}`}>
                    <h2
                      id={`group-${g}`}
                      className={`mb-2 px-1 text-sm font-semibold ${g === 'late' ? 'text-danger' : 'text-muted'}`}
                    >
                      {texts.groups[g]}
                    </h2>
                    <ul
                      aria-labelledby={`group-${g}`}
                      className="divide-y divide-border/70 overflow-hidden rounded-card bg-surface shadow-card"
                    >
                      {ofGroup.map((r) => (
                        <RecurringRow
                          key={r.id}
                          row={r}
                          month={month}
                          category={categories.get(r.category_id)}
                          busy={busy}
                          onOpen={() => setOpen({ row: r, mode: 'edit' })}
                          onToggle={() => toggle(r)}
                        />
                      ))}
                    </ul>
                  </section>
                );
              })}
            </div>
          </div>
        )}
      </QueryStatus>

      {open?.mode === 'edit' && (
        <Dialog title={texts.edit} onClose={close}>
          <EditRecurringForm
            row={open.row}
            month={month}
            onDone={() => {
              close();
              toast.show(tr('Alterações salvas.', 'Changes saved.'));
            }}
            onEnd={() => setOpen({ row: open.row, mode: 'end' })}
            onDelete={() => {
              remove.reset();
              setOpen({ row: open.row, mode: 'delete' });
            }}
          />
        </Dialog>
      )}

      {open?.mode === 'end' && (
        <Dialog
          title={tr('Encerrar', 'End')}
          onBack={() => setOpen({ row: open.row, mode: 'edit' })}
          onClose={close}
        >
          <EndRecurringForm
            row={open.row}
            month={month}
            onDone={() => {
              close();
              toast.show(tr('Item encerrado.', 'Item ended.'));
            }}
          />
        </Dialog>
      )}

      {open?.mode === 'delete' && (
        <Dialog
          title={tr('Apagar de todos os meses?', 'Delete from every month?')}
          onBack={() => setOpen({ row: open.row, mode: 'edit' })}
          onClose={close}
        >
          <div className="flex flex-col gap-4">
            <p>
              <strong>{open.row.name}</strong>
              {tr(
                ' sai de todos os meses, com os valores e os pagamentos. Os meses passados vão mudar.',
                ' is removed from every month, with its amounts and payments. Past months will change.',
              )}
            </p>
            {remove.isError && <p className="text-sm text-danger">{errorMessage(remove.error)}</p>}
            <div className="flex gap-2 [&>*]:flex-1">
              <Button variant="secondary" onClick={close}>
                {tr('Cancelar', 'Cancel')}
              </Button>
              <Button
                variant="danger"
                busy={remove.isPending}
                onClick={() =>
                  remove.mutate(open.row.id, {
                    onSuccess: () => {
                      close();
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

      {open?.mode === 'pay' && (
        <Dialog title={open.row.name} onClose={close}>
          <MarkPaidForm
            row={open.row}
            month={month}
            onDone={() => {
              close();
              toast.show(texts.marked);
            }}
          />
        </Dialog>
      )}

      {creating && (
        <Dialog title={texts.dialog} onClose={() => setCreating(undefined)}>
          <RecurringForm
            kind={kind}
            month={month}
            name={creating.name}
            onDone={() => {
              setCreating(undefined);
              toast.show(texts.saved);
            }}
          />
        </Dialog>
      )}
    </Page>
  );
}
