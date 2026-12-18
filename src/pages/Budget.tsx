import { useState } from 'react';
import { Link } from 'react-router';
import { Button } from '../components/Button';
import { buttonClass } from '../components/buttonClass';
import { Card } from '../components/Card';
import { Dialog } from '../components/Dialog';
import { EmptyState } from '../components/EmptyState';
import { Icon } from '../components/Icon';
import { MonthPicker } from '../components/MonthPicker';
import { Page } from '../components/Page';
import { ProgressBar } from '../components/ProgressBar';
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
import { BudgetBar } from '../features/budget/BudgetBar';
import { BudgetForm } from '../features/budget/BudgetForm';
import { budgetStatusText } from '../features/budget/statusText';
import { useCategoryMap } from '../features/categories/api';
import { CategoryBadge } from '../features/categories/CategoryBadge';
import { addMonths, lastDayOf, monthInText, monthOf, todaySP } from '../lib/dates';
import { errorMessage } from '../lib/errors';
import { tr } from '../lib/i18n';
import { formatMoney } from '../lib/money';

const share = (r: BudgetRow) => r.spent_cents / Math.max(r.budget_cents!, 1);

/** Gasto de quanto foi planejado, quanto ainda dá para gastar e, no mês atual, quantos dias faltam. */
function Overview({ rows, month }: { rows: BudgetRow[]; month: string }) {
  const today = todaySP();
  const budget = rows.reduce((sum, r) => sum + r.budget_cents!, 0);
  const spent = rows.reduce((sum, r) => sum + r.spent_cents, 0);
  const left = budget - spent;
  const days = Number(lastDayOf(month).slice(8)) - Number(today.slice(8)) + 1;
  return (
    <Card aria-label={tr('Resumo do orçamento', 'Budget summary')}>
      <h2 className="text-sm font-medium text-muted">
        {left >= 0
          ? tr('Ainda pode gastar', 'Left to spend')
          : tr('Passou do total', 'Over the total')}
      </h2>
      <p
        className={`text-[2.5rem] leading-tight font-bold tracking-tight tabular-nums md:text-5xl ${left < 0 ? 'text-danger' : ''}`}
      >
        {formatMoney(Math.abs(left))}
      </p>
      <div className="mt-4 mb-2">
        <ProgressBar
          label={tr('Gasto do orçamento', 'Budget spent')}
          value={spent}
          max={Math.max(budget, 1)}
          tone={left < 0 ? 'danger' : 'primary'}
        />
      </div>
      <p className="flex flex-wrap justify-between gap-x-4 text-sm text-muted">
        <span>
          {tr(
            `${formatMoney(spent)} de ${formatMoney(budget)}`,
            `${formatMoney(spent)} of ${formatMoney(budget)}`,
          )}
        </span>
        {month === monthOf(today) && (
          <span>
            {days === 1
              ? tr('último dia do mês', 'last day of the month')
              : tr(`faltam ${days} dias`, `${days} days left`)}
          </span>
        )}
      </p>
      {month === monthOf(today) && days > 1 && left >= days && (
        <p className="mt-3 border-t border-border/70 pt-3 text-sm font-medium">
          {tr(
            `Dá ${formatMoney(Math.floor(left / days))} por dia até o fim do mês.`,
            `That's ${formatMoney(Math.floor(left / days))} a day until the end of the month.`,
          )}
        </p>
      )}
    </Card>
  );
}

/** Limite de gasto do dia a dia por categoria no mês, com o estado em texto. */
export function Budget() {
  const [month, setMonth] = useMonthParam();
  const previous = addMonths(month, -1);
  const status = useBudgetStatus(month);
  const before = useBudgetStatus(previous);
  const categories = useCategoryMap();
  const [editing, setEditing] = useState<BudgetRow>();
  const [copying, setCopying] = useState(false);
  const toast = useToast();
  const copy = useCopyBudget();
  const remove = useDeleteBudget();
  const restore = useSetBudget();

  const rows = status.data ?? [];
  const budgeted = rows.filter((r) => r.budget_cents !== null).sort((a, b) => share(b) - share(a));
  // Quem já teve gasto no mês vem primeiro.
  const free = rows
    .filter((r) => r.budget_cents === null)
    .sort((a, b) => b.spent_cents - a.spent_cents);
  // Com algum limite definido, as categorias sem gasto ficam atrás do "Ver todas".
  const [showAll, setShowAll] = useState(false);
  const shown = showAll || budgeted.length === 0 ? free : free.filter((r) => r.spent_cents > 0);
  const toCopy = (before.data ?? []).filter(
    (p) => p.budget_cents !== null && free.some((r) => r.category_id === p.category_id),
  );

  function copyPrevious() {
    copy.mutate(
      { p_from: previous, p_to: month },
      {
        onSuccess: (n) => {
          setCopying(false);
          toast.show(
            n === 1
              ? tr('1 limite copiado.', '1 limit copied.')
              : tr(`${n} limites copiados.`, `${n} limits copied.`),
          );
        },
        onError: (e) => toast.show(errorMessage(e)),
      },
    );
  }

  /** Remove na hora; o "Desfazer" grava o mesmo limite de novo. */
  function removeWithUndo(row: BudgetRow) {
    setEditing(undefined);
    const again = {
      p_category_id: row.category_id,
      p_month: month,
      p_amount_cents: row.budget_cents!,
    };
    remove.mutate(
      { categoryId: row.category_id, month },
      {
        onError: (e) => toast.show(errorMessage(e)),
        onSuccess: () =>
          toast.show(tr('Limite removido.', 'Limit removed.'), {
            label: tr('Desfazer', 'Undo'),
            onAction: () => restore.mutate(again, { onError: (e) => toast.show(errorMessage(e)) }),
          }),
      },
    );
  }

  return (
    <Page
      title={tr('Orçamento', 'Budget')}
      description={tr(
        'Defina quanto quer gastar por mês em cada categoria. A gente avisa quando estiver chegando no limite.',
        "Set how much you want to spend on each category. We'll tell you when you get close to the limit.",
      )}
      back={{ to: '/planejamento', label: tr('Voltar para Planejamento', 'Back to Planning') }}
      actions={
        <>
          <MonthPicker month={month} onChange={setMonth} />
          {toCopy.length > 0 && (
            <Button variant="secondary" icon="copy" onClick={() => setCopying(true)}>
              {tr('Copiar do mês anterior', 'Copy from last month')}
            </Button>
          )}
        </>
      }
    >
      <QueryStatus query={status}>
        {rows.length === 0 ? (
          <Card>
            <EmptyState
              icon="tag"
              title={tr('Nenhuma categoria ativa.', 'No active categories.')}
              text={tr(
                'Crie ou restaure uma categoria para definir o limite dela.',
                'Create or restore a category to set its limit.',
              )}
            >
              <Link to="/configuracoes/categorias" className={buttonClass()}>
                {tr('Ver categorias', 'See categories')}
              </Link>
            </EmptyState>
          </Card>
        ) : (
          <>
            {budgeted.length > 0 && (
              <>
                <Overview rows={budgeted} month={month} />
                <ul
                  aria-label={tr('Com limite', 'With a limit')}
                  className="grid gap-5 md:grid-cols-2"
                >
                  {budgeted.map((r) => {
                    const category = categories.get(r.category_id);
                    return (
                      <Card
                        as="li"
                        key={r.category_id}
                        className="relative flex flex-col gap-3 transition hover:shadow-float"
                      >
                        <div className="flex items-center gap-3">
                          <CategoryBadge color={category?.color} icon={category?.icon} />
                          <button
                            type="button"
                            onClick={() => setEditing(r)}
                            className="min-w-0 flex-1 text-left text-lg font-semibold after:absolute after:inset-0 after:rounded-card"
                          >
                            {r.name}
                          </button>
                          <Icon name="pencil" className="size-5 text-muted" />
                        </div>
                        <BudgetBar row={r} color={category?.color} />
                        <p className="flex flex-wrap justify-between gap-x-3 text-sm">
                          <span
                            className={`font-semibold ${r.status === 'over' ? 'text-danger' : r.status === 'warning' ? 'text-alert-text' : ''}`}
                          >
                            {budgetStatusText(r)}
                          </span>
                          <span className="text-muted">
                            {tr(
                              `${formatMoney(r.spent_cents)} de ${formatMoney(r.budget_cents!)}`,
                              `${formatMoney(r.spent_cents)} of ${formatMoney(r.budget_cents!)}`,
                            )}
                          </span>
                        </p>
                      </Card>
                    );
                  })}
                </ul>
              </>
            )}
            {free.length > 0 && (
              <section aria-labelledby="free-title">
                <h2 id="free-title" className="mb-2 px-1 text-sm font-semibold text-muted">
                  {tr('Sem limite definido', 'No limit set')}
                </h2>
                <ul
                  aria-labelledby="free-title"
                  className="divide-y divide-border/70 overflow-hidden rounded-card bg-surface shadow-card"
                >
                  {shown.map((r) => {
                    const category = categories.get(r.category_id);
                    return (
                      <li key={r.category_id}>
                        <button
                          type="button"
                          onClick={() => setEditing(r)}
                          className="flex min-h-12 w-full items-center gap-3 px-4 text-left hover:bg-fill/60"
                        >
                          <CategoryBadge size="sm" color={category?.color} icon={category?.icon} />
                          <span className="min-w-0 flex-1 truncate">{r.name}</span>
                          {r.spent_cents > 0 && (
                            <span className="text-sm text-muted">
                              {tr(
                                `${formatMoney(r.spent_cents)} gastos`,
                                `${formatMoney(r.spent_cents)} spent`,
                              )}
                            </span>
                          )}
                          <span className="flex items-center gap-1 text-sm font-medium text-primary">
                            <Icon name="plus" className="size-4" />
                            {tr('Definir', 'Set')}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                  {shown.length < free.length && (
                    <li>
                      <button
                        type="button"
                        onClick={() => setShowAll(true)}
                        className="min-h-12 w-full px-4 text-left text-sm font-medium text-primary hover:bg-fill/60"
                      >
                        {tr(
                          `Ver todas as categorias (${free.length})`,
                          `See all categories (${free.length})`,
                        )}
                      </button>
                    </li>
                  )}
                </ul>
              </section>
            )}
          </>
        )}
      </QueryStatus>

      {editing && (
        <Dialog
          title={tr(`Limite de ${editing.name}`, `${editing.name} limit`)}
          onClose={() => setEditing(undefined)}
        >
          <BudgetForm
            row={editing}
            month={month}
            onDone={() => {
              setEditing(undefined);
              toast.show(tr('Limite salvo.', 'Limit saved.'));
            }}
            onRemove={editing.budget_cents === null ? undefined : () => removeWithUndo(editing)}
          />
        </Dialog>
      )}
      {copying && (
        <Dialog
          title={tr(`Copiar de ${monthInText(previous)}?`, `Copy from ${monthInText(previous)}?`)}
          onClose={() => setCopying(false)}
        >
          <div className="flex flex-col gap-4">
            <ul className="divide-y divide-border/70 rounded-2xl bg-fill/60 px-4">
              {toCopy.map((r) => (
                <li key={r.category_id} className="flex justify-between gap-3 py-2.5">
                  <span>{r.name}</span>
                  <span className="font-medium tabular-nums">{formatMoney(r.budget_cents!)}</span>
                </li>
              ))}
            </ul>
            <p className="text-sm text-muted">
              {tr(
                'O que você já definiu neste mês continua igual.',
                "Limits you've already set this month stay the same.",
              )}
            </p>
            <Button busy={copy.isPending} onClick={copyPrevious}>
              {tr('Copiar', 'Copy')}
            </Button>
          </div>
        </Dialog>
      )}
    </Page>
  );
}
