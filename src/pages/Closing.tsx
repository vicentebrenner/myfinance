import { useRef, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router';
import { Alert } from '../components/Alert';
import { Button } from '../components/Button';
import { Field } from '../components/Field';
import { QueryStatus } from '../components/QueryStatus';
import { useToast } from '../components/useToast';
import { useBudgetStatus, type BudgetRow } from '../features/budget/api';
import {
  useCloseMonth,
  useClosings,
  useMonthSpending,
  useReopenMonth,
  type Adjustment,
  type Spending,
} from '../features/closing/api';
import { budgetResultText, categoryResultText } from '../features/closing/closingText';
import { amountSchema } from '../features/recurring/schema';
import { addMonths, formatMonth, monthOf, todaySP } from '../lib/dates';
import { errorMessage } from '../lib/errors';
import { AMOUNT_PLACEHOLDER, centsToInput, formatBRL } from '../lib/money';
import { LOCALE, tr } from '../lib/i18n';

type Row = BudgetRow & { launched: number; informed: number | null; adjusted: boolean };

/** Categorias com gasto variável ou orçamento no mês, com o lançado e o informado no fechamento. */
function closingRows(budget: BudgetRow[], spending: Spending[]): Row[] {
  const byCategory = new Map(spending.map((s) => [s.category_id, s]));
  return budget
    .map((b) => {
      const s = byCategory.get(b.category_id);
      return {
        ...b,
        launched: s?.launched_cents ?? 0,
        informed: s?.informed_cents ?? null,
        adjusted: s?.adjusted ?? false,
      };
    })
    .filter(
      (r) => r.budget_cents !== null || r.spent_cents > 0 || r.launched > 0 || r.informed !== null,
    );
}

/** Mês do endereço (`?mes=2027-01`); sem ele, o mês anterior ao de hoje. */
function useClosingMonth() {
  const [params] = useSearchParams();
  const param = params.get('mes') ?? '';
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(param) ? `${param}-01` : addMonths(monthOf(todaySP()), -1);
}

export function Closing() {
  const month = useClosingMonth();
  const budget = useBudgetStatus(month);
  const spending = useMonthSpending(month);
  const closings = useClosings();
  const closing = closings.data?.find((c) => c.month === month);
  const available = month < monthOf(todaySP());
  const rows = budget.data && spending.data ? closingRows(budget.data, spending.data) : [];

  return (
    <main className="mx-auto flex max-w-3xl flex-col gap-5 px-5 py-8">
      <Link to="/historico" className="self-start text-primary underline">
        {tr('‹ Histórico', '‹ History')}
      </Link>
      <h1 className="text-2xl font-semibold">
        {tr(`Fechamento de ${formatMonth(month).toLowerCase()}`, `${formatMonth(month)} closing`)}
      </h1>
      {!available ? (
        <p className="rounded-lg border border-border bg-surface p-5">
          {tr(
            'Este mês ainda não acabou. O fechamento abre no dia 1 do mês seguinte.',
            "This month isn't over yet. Closing opens on the 1st of the next month.",
          )}
        </p>
      ) : (
        <QueryStatus query={budget.isError ? budget : spending.isError ? spending : closings}>
          {budget.data &&
            spending.data &&
            closings.data &&
            (closing?.status === 'closed' ? (
              <ClosedView month={month} rows={rows} closedAt={closing.closed_at} />
            ) : (
              <ClosingForm
                key={`${month}:${closing?.status ?? ''}`}
                month={month}
                rows={rows}
                reopened={closing?.status === 'reopened'}
              />
            ))}
        </QueryStatus>
      )}
    </main>
  );
}

function ClosedView({ month, rows, closedAt }: { month: string; rows: Row[]; closedAt: string }) {
  const reopen = useReopenMonth();
  const toast = useToast();
  const budgeted = rows.filter((r) => r.budget_cents !== null);
  const over = budgeted.filter((r) => r.spent_cents > r.budget_cents!).length;
  const date = new Date(closedAt).toLocaleDateString(LOCALE, { timeZone: 'America/Sao_Paulo' });
  return (
    <>
      <section
        aria-label={tr('Resultado', 'Result')}
        className="flex flex-col gap-1 rounded-lg border border-border bg-surface p-5"
      >
        <p className="text-lg font-semibold">{budgetResultText(budgeted.length, over)}</p>
        <p className="text-sm text-muted">
          {tr(`Mês fechado em ${date}.`, `Month closed on ${date}.`)}
        </p>
      </section>
      {rows.length === 0 ? (
        <p className="text-muted">
          {tr(
            'Nenhum gasto variável nem orçamento neste mês.',
            'No day-to-day spending or budget this month.',
          )}
        </p>
      ) : (
        <ul
          aria-label={tr('Categorias', 'Categories')}
          className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-surface"
        >
          {rows.map((r) => (
            <li key={r.category_id} className="flex flex-col gap-1 p-4">
              <div className="flex flex-wrap justify-between gap-2">
                <span className="font-medium">{r.name}</span>
                <span>{categoryResultText(r.budget_cents, r.spent_cents)}</span>
              </div>
              <p className="text-sm">
                {tr(
                  `Lançado ${formatBRL(r.launched)} · Ajuste ${formatBRL(r.spent_cents - r.launched)} · Considerado ${formatBRL(r.spent_cents)}`,
                  `Recorded ${formatBRL(r.launched)} · Adjustment ${formatBRL(r.spent_cents - r.launched)} · Counted ${formatBRL(r.spent_cents)}`,
                )}
              </p>
              {r.adjusted && (
                <p className="text-sm text-muted">
                  {tr('Total ajustado no fechamento.', 'Total adjusted at closing.')}
                </p>
              )}
            </li>
          ))}
        </ul>
      )}
      <Button
        variant="secondary"
        busy={reopen.isPending}
        onClick={() =>
          reopen.mutate(month, {
            onSuccess: () =>
              toast.show(
                tr(
                  'Mês reaberto. Os ajustes foram desligados.',
                  'Month reopened. The adjustments were turned off.',
                ),
              ),
            onError: (e) => toast.show(errorMessage(e)),
          })
        }
      >
        {tr('Reabrir mês', 'Reopen month')}
      </Button>
    </>
  );
}

function ClosingForm({ month, rows, reopened }: { month: string; rows: Row[]; reopened: boolean }) {
  // Valor informado por categoria; ausente = confirma o lançado. O reaberto volta preenchido.
  const [informed, setInformed] = useState<Record<string, string>>(() =>
    Object.fromEntries(
      rows
        .filter((r) => r.informed !== null)
        .map((r) => [r.category_id, centsToInput(r.informed!)]),
    ),
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [failure, setFailure] = useState<string>();
  const sending = useRef(false);
  const close = useCloseMonth();
  const toast = useToast();

  function choose(row: Row, inform: boolean) {
    setInformed((current) => {
      const next = { ...current };
      if (inform) next[row.category_id] = centsToInput(row.launched);
      else delete next[row.category_id];
      return next;
    });
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (sending.current) return;
    const adjustments: Adjustment[] = [];
    const found: Record<string, string> = {};
    for (const [category_id, text] of Object.entries(informed)) {
      const cents = amountSchema(true).safeParse(text);
      if (cents.success) adjustments.push({ category_id, informed_total_cents: cents.data });
      else found[category_id] = cents.error.issues[0]!.message;
    }
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    setFailure(undefined);
    sending.current = true;
    try {
      await close.mutateAsync({ month, adjustments });
      toast.show(tr('Mês fechado.', 'Month closed.'));
    } catch (e) {
      setFailure(errorMessage(e));
    } finally {
      sending.current = false;
    }
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      {failure && <Alert tone="error">{failure}</Alert>}
      <p className="text-muted">
        {reopened
          ? tr(
              'Mês reaberto: os ajustes estão desligados e a sobra segue os lançamentos. Os totais que você informou antes já estão preenchidos.',
              'Month reopened: the adjustments are off and the surplus follows your transactions. The totals you entered before are already filled in.',
            )
          : tr(
              'Para cada categoria, confirme o lançado ou informe o total real (do extrato, por exemplo). Os lançamentos não mudam.',
              "For each category, confirm the recorded total or enter the real one (from your bank statement, for example). Your transactions don't change.",
            )}
      </p>
      {rows.length === 0 && (
        <p className="text-muted">
          {tr(
            'Nenhum gasto variável nem orçamento neste mês.',
            'No day-to-day spending or budget this month.',
          )}
        </p>
      )}
      {rows.map((r) => {
        const inform = r.category_id in informed;
        return (
          <fieldset
            key={r.category_id}
            className="flex flex-col gap-2 rounded-lg border border-border bg-surface p-4"
          >
            <legend className="px-1 font-medium">{r.name}</legend>
            <p className="text-sm">
              {tr(
                `Lançado ${formatBRL(r.launched)}${r.budget_cents !== null ? ` · Orçamento ${formatBRL(r.budget_cents)}` : ''}`,
                `Recorded ${formatBRL(r.launched)}${r.budget_cents !== null ? ` · Budget ${formatBRL(r.budget_cents)}` : ''}`,
              )}
            </p>
            <label className="flex items-center gap-2">
              <input
                type="radio"
                name={`choice-${r.category_id}`}
                checked={!inform}
                onChange={() => choose(r, false)}
              />
              {tr('Confirmar o lançado', 'Confirm the recorded total')}
            </label>
            <label className="flex items-center gap-2">
              <input
                type="radio"
                name={`choice-${r.category_id}`}
                checked={inform}
                onChange={() => choose(r, true)}
              />
              {tr('Informar o total real', 'Enter the real total')}
            </label>
            {inform && (
              <Field
                label={tr(`Total real de ${r.name}`, `Real total for ${r.name}`)}
                name={`total-${r.category_id}`}
                inputMode="decimal"
                autoComplete="off"
                placeholder={AMOUNT_PLACEHOLDER}
                value={informed[r.category_id]}
                onChange={(e) =>
                  setInformed((current) => ({ ...current, [r.category_id]: e.target.value }))
                }
                error={errors[r.category_id]}
              />
            )}
          </fieldset>
        );
      })}
      <Button type="submit" busy={close.isPending}>
        {tr('Fechar mês', 'Close month')}
      </Button>
    </form>
  );
}
