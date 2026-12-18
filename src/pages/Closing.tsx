import { useRef, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router';
import { Alert } from '../components/Alert';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { CardTitle } from '../components/CardTitle';
import { Dialog } from '../components/Dialog';
import { EmptyState } from '../components/EmptyState';
import { Icon } from '../components/Icon';
import { IconButton } from '../components/IconButton';
import { Menu } from '../components/Menu';
import { MoneyField } from '../components/MoneyField';
import { Page } from '../components/Page';
import { QueryStatus } from '../components/QueryStatus';
import { Stat } from '../components/Stat';
import { useToast } from '../components/useToast';
import {
  useBudgetStatus,
  useMonthSummary,
  type BudgetRow,
  type MonthSummary,
} from '../features/budget/api';
import { useCategoryMap } from '../features/categories/api';
import { CategoryBadge } from '../features/categories/CategoryBadge';
import {
  useCloseMonth,
  useClosings,
  useMonthSpending,
  useReopenMonth,
  type Adjustment,
  type Spending,
} from '../features/closing/api';
import { budgetResultText, categoryResultText } from '../features/closing/closingText';
import { compareText } from '../features/home/compareText';
import { SpendingDonut } from '../features/home/SpendingDonut';
import { amountSchema } from '../features/recurring/schema';
import { useLaunch } from '../features/transactions/useLaunch';
import { addMonths, monthInText, monthOf, todaySP } from '../lib/dates';
import { errorMessage } from '../lib/errors';
import { LOCALE, tr } from '../lib/i18n';
import { centsToInput, formatMoney } from '../lib/money';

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
  const name = monthInText(month);
  const budget = useBudgetStatus(month);
  const spending = useMonthSpending(month);
  const summary = useMonthSummary(month);
  const closings = useClosings();
  const launch = useLaunch();
  const closing = closings.data?.find((c) => c.month === month);
  const closed = closing?.status === 'closed';
  const available = month < monthOf(todaySP());
  const rows = budget.data && spending.data ? closingRows(budget.data, spending.data) : [];
  const s = summary.data;
  const empty = !closed && rows.length === 0 && !!s && Object.values(s).every((v) => !v);
  const failed = [budget, spending, summary].find((q) => q.isError || q.isPending) ?? closings;

  return (
    <Page
      title={tr(`Fechamento de ${name}`, `${name} closing`)}
      description={
        closed
          ? tr(
              `Fechado em ${dateText(closing.closed_at)}`,
              `Closed on ${dateText(closing.closed_at)}`,
            )
          : tr(
              'Confira se os gastos batem com o seu extrato e encerre o mês.',
              'Check your spending against your bank statement and close the month.',
            )
      }
      back={{ to: '/historico', label: tr('Voltar para Histórico', 'Back to History') }}
      actions={closed && <ReopenMenu month={month} name={name} />}
    >
      {!available ? (
        <Card>
          <EmptyState
            icon="calendar"
            title={tr('Este mês ainda não acabou.', "This month isn't over yet.")}
            text={tr(
              'O fechamento abre no dia 1 do mês seguinte.',
              'Closing opens on the 1st of the next month.',
            )}
          />
        </Card>
      ) : (
        <QueryStatus query={failed}>
          {empty ? (
            <Card>
              <EmptyState
                icon="flag"
                title={tr(`Não há nada para fechar em ${name}.`, `Nothing to close in ${name}.`)}
                text={tr(
                  'Faça um lançamento com a data daquele mês, se quiser.',
                  'Add a transaction dated in that month if you like.',
                )}
              >
                <Button icon="plus" onClick={() => launch.open()}>
                  {tr('Fazer um lançamento', 'Add a transaction')}
                </Button>
              </EmptyState>
            </Card>
          ) : (
            s && (
              <>
                <Totals summary={s} month={month} compare={closed} />
                {closed ? (
                  <Report month={month} rows={rows} />
                ) : (
                  <ClosingForm
                    key={`${month}:${closing?.status ?? ''}`}
                    month={month}
                    rows={rows}
                    reopened={closing?.status === 'reopened'}
                  />
                )}
              </>
            )
          )}
        </QueryStatus>
      )}
    </Page>
  );
}

const dateText = (iso: string) =>
  new Date(iso).toLocaleDateString(LOCALE, { timeZone: 'America/Sao_Paulo' });

/** Sobra em destaque, com entrou e saiu. No mês fechado, comparado com o anterior. */
function Totals({
  summary: s,
  month,
  compare,
}: {
  summary: MonthSummary;
  month: string;
  compare: boolean;
}) {
  const previous = addMonths(month, -1);
  const before = useMonthSummary(previous).data;
  const out = s.fixed_cents + s.variable_cents;
  const p = compare ? before : undefined;
  return (
    <Card aria-label={tr('Resumo do mês', 'Month summary')}>
      <h2 className="text-sm font-medium text-muted">{tr('Sobrou', 'Left over')}</h2>
      <p
        className={`text-[2.5rem] leading-tight font-bold tracking-tight tabular-nums md:text-5xl ${s.realized_cents < 0 ? 'text-danger' : ''}`}
      >
        {formatMoney(s.realized_cents)}
      </p>
      {p && (
        <p className="text-sm text-muted">
          {compareText(s.realized_cents, p.realized_cents, previous)}
        </p>
      )}
      <dl className="mt-4 grid gap-2 sm:grid-cols-3">
        <Stat label={tr('Entrou', 'In')} cents={s.income_cents}>
          {p && compareText(s.income_cents, p.income_cents, previous)}
        </Stat>
        <Stat label={tr('Saiu', 'Out')} cents={out}>
          {p && compareText(out, p.fixed_cents + p.variable_cents, previous)}
        </Stat>
        <Stat label={tr('Guardou', 'Saved')} cents={s.saved_cents - s.withdrawn_cents} />
      </dl>
    </Card>
  );
}

function ReopenMenu({ month, name }: { month: string; name: string }) {
  const reopen = useReopenMonth();
  const toast = useToast();
  const [asking, setAsking] = useState(false);
  return (
    <>
      <Menu
        label={tr('Opções do fechamento', 'Closing options')}
        items={[
          {
            label: tr('Reabrir mês', 'Reopen month'),
            icon: 'restore',
            onSelect: () => setAsking(true),
          },
        ]}
      />
      {asking && (
        <Dialog title={tr(`Reabrir ${name}?`, `Reopen ${name}?`)} onClose={() => setAsking(false)}>
          <div className="flex flex-col gap-4">
            <p>
              {tr(
                'Os totais que você informou deixam de valer até fechar de novo. Os lançamentos não mudam.',
                "The totals you entered stop counting until you close it again. Your transactions don't change.",
              )}
            </p>
            <div className="flex gap-2 [&>*]:flex-1">
              <Button variant="secondary" onClick={() => setAsking(false)}>
                {tr('Cancelar', 'Cancel')}
              </Button>
              <Button
                busy={reopen.isPending}
                onClick={() =>
                  reopen.mutate(month, {
                    onSuccess: () => toast.show(tr('Mês reaberto.', 'Month reopened.')),
                    onError: (e) => toast.show(errorMessage(e)),
                  })
                }
              >
                {tr('Reabrir', 'Reopen')}
              </Button>
            </div>
          </div>
        </Dialog>
      )}
    </>
  );
}

/** Mês fechado: para onde foi o dinheiro e o que ficou dentro ou passou do limite. */
function Report({ month, rows }: { month: string; rows: Row[] }) {
  const categories = useCategoryMap();
  const budgeted = rows.filter((r) => r.budget_cents !== null);
  const over = budgeted.filter((r) => r.spent_cents > r.budget_cents!).length;
  return (
    <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
      <SpendingDonut month={month} />
      <Card aria-labelledby="result-title">
        <CardTitle id="result-title">{budgetResultText(budgeted.length, over)}</CardTitle>
        {rows.length === 0 ? (
          <p className="text-muted">
            {tr('Nenhum gasto do dia a dia neste mês.', 'No day-to-day spending this month.')}
          </p>
        ) : (
          <ul aria-label={tr('Categorias', 'Categories')} className="divide-y divide-border/70">
            {rows.map((r) => {
              const category = categories.get(r.category_id);
              const passed = r.budget_cents !== null && r.spent_cents > r.budget_cents;
              return (
                <li key={r.category_id} className="flex items-center gap-3 py-3">
                  <CategoryBadge color={category?.color} icon={category?.icon} />
                  <div className="min-w-0 flex-1">
                    <p className="font-medium">{r.name}</p>
                    <p className={`text-sm ${passed ? 'font-medium text-danger' : 'text-muted'}`}>
                      {categoryResultText(r.budget_cents, r.spent_cents)}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-semibold tabular-nums">{formatMoney(r.spent_cents)}</p>
                    {r.adjusted && (
                      <p className="text-sm text-muted">
                        {tr(
                          `lançado ${formatMoney(r.launched)}`,
                          `recorded ${formatMoney(r.launched)}`,
                        )}
                      </p>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </div>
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
  const categories = useCategoryMap();

  function confirm(id: string) {
    setInformed((current) =>
      Object.fromEntries(Object.entries(current).filter(([key]) => key !== id)),
    );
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
    <form onSubmit={submit} noValidate className="flex flex-col gap-5">
      {failure && <Alert tone="error">{failure}</Alert>}
      {reopened && (
        <p className="text-sm text-muted">
          {tr(
            'Mês reaberto. Os totais que você informou antes já estão preenchidos.',
            'Month reopened. The totals you entered before are already filled in.',
          )}
        </p>
      )}
      {rows.length > 0 && (
        <ul
          aria-label={tr('Categorias', 'Categories')}
          className="divide-y divide-border/70 overflow-hidden rounded-card bg-surface shadow-card"
        >
          {rows.map((r) => {
            const category = categories.get(r.category_id);
            const inform = r.category_id in informed;
            return (
              <li key={r.category_id} className="flex flex-col gap-3 p-4">
                <div className="flex items-center gap-3">
                  <CategoryBadge color={category?.color} icon={category?.icon} />
                  <div className="min-w-0 flex-1">
                    <p className="font-medium">{r.name}</p>
                    <p className="flex flex-wrap gap-x-3 text-sm whitespace-nowrap text-muted">
                      <span>
                        {tr(
                          `Lançado ${formatMoney(r.launched)}`,
                          `Recorded ${formatMoney(r.launched)}`,
                        )}
                      </span>
                      {r.budget_cents !== null && (
                        <span>
                          {tr(
                            `Limite ${formatMoney(r.budget_cents)}`,
                            `Limit ${formatMoney(r.budget_cents)}`,
                          )}
                        </span>
                      )}
                    </p>
                  </div>
                  {inform ? (
                    <Button small variant="plain" onClick={() => confirm(r.category_id)}>
                      {tr('Usar o lançado', 'Use the recorded total')}
                    </Button>
                  ) : (
                    <>
                      <span className="flex items-center gap-1 text-sm font-medium text-primary">
                        <Icon name="check" className="size-4.5" />
                        <span className="max-sm:sr-only">{tr('Está certo', 'Correct')}</span>
                      </span>
                      <IconButton
                        icon="pencil"
                        label={tr(
                          `Informar o total de ${r.name}`,
                          `Enter the real total for ${r.name}`,
                        )}
                        onClick={() =>
                          setInformed({ ...informed, [r.category_id]: centsToInput(r.launched) })
                        }
                      />
                    </>
                  )}
                </div>
                {inform && (
                  <MoneyField
                    label={tr(`Total de ${r.name} no extrato`, `${r.name} total on your statement`)}
                    name={`total-${r.category_id}`}
                    value={informed[r.category_id]}
                    onChange={(e) => setInformed({ ...informed, [r.category_id]: e.target.value })}
                    error={errors[r.category_id]}
                  />
                )}
              </li>
            );
          })}
        </ul>
      )}
      <Button type="submit" busy={close.isPending} className="self-start">
        {rows.length > 0 && Object.keys(informed).length === 0
          ? tr(
              `Tudo certo, fechar ${monthInText(month).split(' ')[0]}`,
              `All correct, close ${monthInText(month).split(' ')[0]}`,
            )
          : tr(`Fechar ${monthInText(month)}`, `Close ${monthInText(month)}`)}
      </Button>
    </form>
  );
}
