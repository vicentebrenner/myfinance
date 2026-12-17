import { useState } from 'react';
import { Button } from '../components/Button';
import { Dialog } from '../components/Dialog';
import { MonthPicker } from '../components/MonthPicker';
import { Link } from 'react-router';
import { QueryStatus } from '../components/QueryStatus';
import { useMonthParam } from '../components/useMonthParam';
import { useToast } from '../components/useToast';
import {
  useBudgetStatus,
  useCopyBudget,
  useDeleteBudget,
  useSetBudget,
  type BudgetRow,
} from '../features/budget/api';
import { BudgetForm } from '../features/budget/BudgetForm';
import { BudgetBar } from '../features/budget/BudgetBar';
import { budgetStatusText } from '../features/budget/statusText';
import { addMonths } from '../lib/dates';
import { errorMessage } from '../lib/errors';
import { formatBRL } from '../lib/money';

function amounts(row: BudgetRow) {
  return row.budget_cents === null
    ? formatBRL(row.spent_cents)
    : `${formatBRL(row.spent_cents)} de ${formatBRL(row.budget_cents)}`;
}

/** Teto de gasto variável por categoria no mês, com o estado em texto. */
export function Budget() {
  const [month, setMonth] = useMonthParam();
  const status = useBudgetStatus(month);
  const [editing, setEditing] = useState<BudgetRow>();
  const toast = useToast();
  const copy = useCopyBudget();
  const remove = useDeleteBudget();
  const restore = useSetBudget();

  function copyPrevious() {
    copy.mutate(
      { p_from: addMonths(month, -1), p_to: month },
      {
        onSuccess: (n) =>
          toast.show(
            n === 0
              ? 'Nada para copiar.'
              : n === 1
                ? '1 orçamento copiado.'
                : `${n} orçamentos copiados.`,
          ),
        onError: (e) => toast.show(errorMessage(e)),
      },
    );
  }

  /** Remove na hora; o "Desfazer" grava o mesmo teto de novo. */
  function removeWithUndo(row: BudgetRow) {
    setEditing(undefined);
    remove.mutate(
      { categoryId: row.category_id, month },
      {
        onError: (e) => toast.show(errorMessage(e)),
        onSuccess: () =>
          toast.show('Orçamento removido.', {
            label: 'Desfazer',
            onAction: () =>
              restore.mutate(
                {
                  p_category_id: row.category_id,
                  p_month: month,
                  p_amount_cents: row.budget_cents!,
                },
                { onError: (e) => toast.show(errorMessage(e)) },
              ),
          }),
      },
    );
  }

  return (
    <main className="mx-auto flex max-w-3xl flex-col gap-5 px-5 py-8">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-semibold">Orçamento</h1>
        <MonthPicker month={month} onChange={setMonth} />
      </div>
      <p className="text-sm text-muted">
        Teto de gasto variável por categoria. Os fixos ficam de fora.
      </p>
      <div>
        <Button variant="secondary" busy={copy.isPending} onClick={copyPrevious}>
          Copiar do mês anterior
        </Button>
      </div>

      <QueryStatus query={status}>
        {status.data?.length === 0 ? (
          <p className="rounded-lg border border-border bg-surface p-5">
            Nenhuma categoria ativa. Crie ou restaure uma em{' '}
            <Link to="/mais/categorias" className="text-primary underline">
              Categorias
            </Link>
            .
          </p>
        ) : (
          <ul
            aria-label="Categorias"
            className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-surface"
          >
            {status.data?.map((row) => (
              <li key={row.category_id} className="flex flex-col gap-2 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setEditing(row)}
                    className="min-h-11 text-left font-medium underline-offset-2 hover:underline"
                  >
                    {row.name}
                  </button>
                  <p className="text-sm">
                    {amounts(row)} · <span className="font-medium">{budgetStatusText(row)}</span>
                  </p>
                </div>
                <BudgetBar row={row} />
              </li>
            ))}
          </ul>
        )}
      </QueryStatus>

      {editing && (
        <Dialog title="Teto do orçamento" onClose={() => setEditing(undefined)}>
          <BudgetForm
            row={editing}
            month={month}
            onDone={() => {
              setEditing(undefined);
              toast.show('Orçamento salvo.');
            }}
            onRemove={editing.budget_cents === null ? undefined : () => removeWithUndo(editing)}
          />
        </Dialog>
      )}
    </main>
  );
}
