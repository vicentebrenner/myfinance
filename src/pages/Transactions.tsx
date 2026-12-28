import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router';
import { Button } from '../components/Button';
import { listClass } from '../components/listClass';
import { Card } from '../components/Card';
import { CardTitle } from '../components/CardTitle';
import { EmptyState } from '../components/EmptyState';
import { MonthPicker } from '../components/MonthPicker';
import { Page } from '../components/Page';
import { QueryStatus } from '../components/QueryStatus';
import { Stat } from '../components/Stat';
import { useMonthParam } from '../components/useMonthParam';
import { useCategoryMap } from '../features/categories/api';
import { CategoryDonut } from '../features/categories/CategoryDonut';
import { afterClosing } from '../features/closing/afterClosing';
import { useClosings } from '../features/closing/api';
import { ExportDialog } from '../features/export/ExportDialog';
import { useCards } from '../features/cards/api';
import { ImportDialog } from '../features/import/ImportDialog';
import { FilterBar, type ListFilters } from '../features/transactions/FilterBar';
import { TransactionRow } from '../features/transactions/TransactionRow';
import { useLaunch } from '../features/transactions/useLaunch';
import {
  useTransactionList,
  type ListedTransaction,
} from '../features/transactions/useTransactionList';
import { useTransactionTotals } from '../features/transactions/useTransactionTotals';
import { formatDayHeading, lastDayOf, todaySP } from '../lib/dates';
import { tr } from '../lib/i18n';
import { formatMoney } from '../lib/money';

function useDebounced(value: string, ms: number) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), ms);
    return () => clearTimeout(timer);
  }, [value, ms]);
  return debounced;
}

function groupByDay(rows: ListedTransaction[]) {
  const days: { day: string; rows: ListedTransaction[] }[] = [];
  for (const row of rows) {
    const last = days.at(-1);
    if (last?.day === row.occurred_on) last.rows.push(row);
    else days.push({ day: row.occurred_on, rows: [row] });
  }
  return days;
}

/** Saldo do dia: "−R$ 80,00" ou "+R$ 20,00". */
function dayTotal(rows: ListedTransaction[]) {
  const cents = rows.reduce(
    (sum, t) => sum + (t.kind === 'income' ? t.amount_cents : -t.amount_cents),
    0,
  );
  return `${cents < 0 ? '−' : '+'}${formatMoney(Math.abs(cents))}`;
}

type Filters = Omit<ListFilters, 'categoryId'>;
const NO_FILTERS: Filters = { search: '', kind: 'all', range: null, sort: 'date_desc' };

export function Transactions() {
  const [month, setMonth] = useMonthParam();
  const [params, setParams] = useSearchParams();
  const [state, setState] = useState(NO_FILTERS);
  // A categoria fica no endereço: a rosca e o Início abrem a lista já filtrada.
  const filters: ListFilters = { ...state, categoryId: params.get('categoria') ?? '' };
  const search = useDebounced(state.search.trim(), 300);
  const launch = useLaunch();
  const [dialog, setDialog] = useState<'import' | 'export' | undefined>(
    params.has('importar') ? 'import' : undefined,
  );
  const categories = useCategoryMap();
  const closings = useClosings().data ?? [];
  const cards = useCards().data ?? [];
  const monthRange = { from: month, to: lastDayOf(month) };

  function change({ categoryId, ...rest }: Partial<ListFilters>) {
    if (Object.keys(rest).length > 0) setState((s) => ({ ...s, ...rest }));
    if (categoryId === undefined) return;
    const next = new URLSearchParams(params);
    if (categoryId) next.set('categoria', categoryId);
    else next.delete('categoria');
    setParams(next, { replace: true });
  }

  const rangeError =
    state.range && state.range.from > state.range.to
      ? tr(
          'A data inicial precisa vir antes da final.',
          'The start date must come before the end date.',
        )
      : undefined;
  const period = state.range && !rangeError ? state.range : monthRange;
  const list = useTransactionList({
    ...period,
    kind: state.kind === 'all' ? null : state.kind,
    categoryId: filters.categoryId || null,
    search,
    sort: state.sort,
  });
  const totalsQuery = useTransactionTotals(period.from, period.to);
  const totals = totalsQuery.data;
  const rows = list.data?.pages.flat() ?? [];
  const filtered = !!(filters.categoryId || search || state.kind !== 'all' || state.range);
  const emptyMonth = list.isSuccess && rows.length === 0 && !filtered;
  const days = groupByDay(rows);
  const byDate = state.sort.startsWith('date');
  const today = todaySP();

  const renderRow = (t: ListedTransaction) => (
    <TransactionRow
      key={t.id}
      transaction={t}
      category={t.category_id ? categories.get(t.category_id) : undefined}
      card={cards.find((c) => c.id === t.card_id)?.name}
      showDate={!byDate}
      afterClosing={afterClosing(t, closings)}
      onOpen={() => launch.open(t)}
    />
  );

  return (
    <Page
      title={tr('Lançamentos', 'Transactions')}
      description={tr('Tudo que entrou e saiu no mês.', 'Everything that came in and went out.')}
      actions={
        <>
          {!state.range && <MonthPicker month={month} onChange={setMonth} />}
          {/* Até o tablet, o + da barra já faz isso. */}
          <Button icon="plus" className="max-lg:hidden" onClick={() => launch.open()}>
            {tr('Novo lançamento', 'New transaction')}
          </Button>
          <Button
            variant="secondary"
            icon="upload"
            className="max-sm:flex-1"
            onClick={() => setDialog('import')}
          >
            {tr('Importar', 'Import')}
          </Button>
          <Button
            variant="secondary"
            icon="download"
            className="max-sm:flex-1"
            onClick={() => setDialog('export')}
          >
            {tr('Exportar', 'Export')}
          </Button>
        </>
      }
    >
      {emptyMonth ? (
        <Card>
          <EmptyState
            icon="receipt"
            title={tr('Nenhum lançamento neste mês.', 'No transactions this month.')}
            text={tr(
              'Anote um gasto ou uma entrada e acompanhe para onde vai o seu dinheiro.',
              'Add an expense or some income and follow where your money goes.',
            )}
          >
            <Button icon="plus" onClick={() => launch.open()}>
              {tr('Fazer um lançamento', 'Add a transaction')}
            </Button>
            <Button variant="plain" onClick={() => setDialog('import')}>
              {tr('Ou traga uma planilha', 'Or bring a spreadsheet')}
            </Button>
          </EmptyState>
        </Card>
      ) : (
        <>
          {totalsQuery.isPending && (
            <Card as="div" className="p-3! sm:p-5!">
              <div className="h-18 animate-pulse rounded-2xl bg-track" />
            </Card>
          )}
          {totals && (
            <Card as="div" className="p-3! sm:p-5!">
              <dl className="flex flex-wrap gap-2 *:flex-1 *:flex-col *:items-start">
                <Stat label={tr('Entrou', 'In')} cents={totals.income} className="text-primary" />
                <Stat label={tr('Saiu', 'Out')} cents={totals.expense} />
              </dl>
            </Card>
          )}
          <FilterBar
            filters={filters}
            onChange={change}
            defaultRange={monthRange}
            rangeError={rangeError}
          />
          <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
            <QueryStatus query={list}>
              {rows.length === 0 ? (
                <Card>
                  <EmptyState
                    compact
                    icon="search"
                    title={tr(
                      'Nada encontrado com esses filtros.',
                      'Nothing found with these filters.',
                    )}
                  >
                    <Button
                      small
                      variant="soft"
                      onClick={() => change({ ...NO_FILTERS, categoryId: '' })}
                    >
                      {tr('Limpar filtros', 'Clear filters')}
                    </Button>
                  </EmptyState>
                </Card>
              ) : (
                <div className="flex min-w-0 flex-col gap-5">
                  {byDate ? (
                    days.map(({ day, rows: ofDay }, i) => (
                      <section key={day} aria-labelledby={`day-${day}`}>
                        <div className="mb-2 flex justify-between gap-3 px-1 text-sm text-muted">
                          <h2 id={`day-${day}`} className="font-semibold">
                            {formatDayHeading(day, today)}
                          </h2>
                          {/* O último dia carregado pode continuar na próxima página. */}
                          {ofDay.length > 1 && !(list.hasNextPage && i === days.length - 1) && (
                            <p className="tabular-nums">{dayTotal(ofDay)}</p>
                          )}
                        </div>
                        <ul aria-labelledby={`day-${day}`} className={listClass}>
                          {ofDay.map(renderRow)}
                        </ul>
                      </section>
                    ))
                  ) : (
                    <ul aria-label={tr('Lançamentos', 'Transactions')} className={listClass}>
                      {rows.map(renderRow)}
                    </ul>
                  )}
                  {list.hasNextPage && (
                    <Button
                      variant="secondary"
                      busy={list.isFetchingNextPage}
                      onClick={() => void list.fetchNextPage()}
                    >
                      {tr('Carregar mais', 'Load more')}
                    </Button>
                  )}
                </div>
              )}
            </QueryStatus>
            {/* Depois da lista: no celular ele fica embaixo dela e pularia. */}
            {!list.isPending && totals && totals.categories.length > 0 && (
              <Card aria-labelledby="by-category">
                <CardTitle id="by-category">
                  {tr('Gastos por categoria', 'Spending by category')}
                </CardTitle>
                <CategoryDonut
                  rows={totals.categories}
                  link={(id) => `/lancamentos?mes=${month.slice(0, 7)}&categoria=${id}`}
                />
              </Card>
            )}
          </div>
        </>
      )}
      {dialog === 'import' && (
        <ImportDialog
          shared={params.has('importar')}
          onClose={() => {
            setDialog(undefined);
            const next = new URLSearchParams(params);
            next.delete('importar');
            setParams(next, { replace: true });
          }}
        />
      )}
      {dialog === 'export' && <ExportDialog onClose={() => setDialog(undefined)} />}
    </Page>
  );
}
