import { useEffect, useState } from 'react';
import { Button } from '../components/Button';
import { Field } from '../components/Field';
import { MonthPicker } from '../components/MonthPicker';
import { QueryStatus } from '../components/QueryStatus';
import { Select } from '../components/Select';
import { useMonthParam } from '../components/useMonthParam';
import { useCategories } from '../features/categories/api';
import { afterClosing } from '../features/closing/afterClosing';
import { useClosings } from '../features/closing/api';
import { TransactionRow } from '../features/transactions/TransactionRow';
import { useLaunch } from '../features/transactions/useLaunch';
import {
  useTransactionList,
  type Sort,
  type TransactionFilters,
} from '../features/transactions/useTransactionList';
import { lastDayOf } from '../lib/dates';
import { tr } from '../lib/i18n';

const SORTS: { value: Sort; label: string }[] = [
  { value: 'date_desc', label: tr('Mais recentes', 'Newest') },
  { value: 'date_asc', label: tr('Mais antigos', 'Oldest') },
  { value: 'amount_desc', label: tr('Maior valor', 'Highest amount') },
  { value: 'amount_asc', label: tr('Menor valor', 'Lowest amount') },
];

function useDebounced(value: string, ms: number) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), ms);
    return () => clearTimeout(timer);
  }, [value, ms]);
  return debounced;
}

export function Transactions() {
  const [month, setMonth] = useMonthParam();
  const [period, setPeriod] = useState<'month' | 'range'>('month');
  const [range, setRange] = useState({ from: '', to: '' });
  const [kind, setKind] = useState<'' | 'expense' | 'income'>('');
  const [categoryId, setCategoryId] = useState('');
  const [searchText, setSearchText] = useState('');
  const [sort, setSort] = useState<Sort>('date_desc');
  const search = useDebounced(searchText.trim(), 300);
  const launch = useLaunch();
  const categories = useCategories();

  const rangeError =
    period !== 'range'
      ? undefined
      : !range.from || !range.to
        ? tr('Preencha as duas datas.', 'Fill in both dates.')
        : range.from > range.to
          ? tr(
              'A data inicial precisa vir antes da final.',
              'The start date must come before the end date.',
            )
          : undefined;
  const useRange = period === 'range' && !rangeError;
  const filters: TransactionFilters = {
    from: useRange ? range.from : month,
    to: useRange ? range.to : lastDayOf(month),
    kind: kind || null,
    categoryId: categoryId || null,
    search,
    sort,
  };
  const list = useTransactionList(filters);
  const rows = list.data?.pages.flat() ?? [];
  const filtered = !!(kind || categoryId || search || period === 'range');
  const closings = useClosings().data ?? [];
  const names = new Map(categories.data?.map((c) => [c.id, c.name]));

  function clearFilters() {
    setKind('');
    setCategoryId('');
    setSearchText('');
    setPeriod('month');
  }

  return (
    <main className="mx-auto flex max-w-3xl flex-col gap-5 px-5 py-8">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-semibold">{tr('Lançamentos', 'Transactions')}</h1>
        {period === 'month' && <MonthPicker month={month} onChange={setMonth} />}
      </div>

      <section
        aria-label={tr('Filtros', 'Filters')}
        className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3"
      >
        <Field
          label={tr('Pesquisar', 'Search')}
          name="search"
          type="search"
          value={searchText}
          onChange={(e) => setSearchText(e.target.value)}
        />
        <Select
          label={tr('Tipo', 'Type')}
          value={kind}
          onChange={(e) => setKind(e.target.value as typeof kind)}
        >
          <option value="">{tr('Todos', 'All')}</option>
          <option value="expense">{tr('Gastos', 'Expenses')}</option>
          <option value="income">{tr('Entradas', 'Income')}</option>
        </Select>
        <Select
          label={tr('Categoria', 'Category')}
          value={categoryId}
          onChange={(e) => setCategoryId(e.target.value)}
        >
          <option value="">{tr('Todas', 'All')}</option>
          {categories.data?.map((c) => (
            <option key={c.id} value={c.id}>
              {c.archived_at ? tr(`${c.name} (arquivada)`, `${c.name} (archived)`) : c.name}
            </option>
          ))}
        </Select>
        <Select
          label={tr('Período', 'Period')}
          value={period}
          onChange={(e) => {
            setPeriod(e.target.value as typeof period);
            setRange({ from: month, to: lastDayOf(month) });
          }}
        >
          <option value="month">{tr('Mês', 'Month')}</option>
          <option value="range">{tr('Intervalo', 'Range')}</option>
        </Select>
        {period === 'range' && (
          <>
            <Field
              label={tr('De', 'From')}
              name="from"
              type="date"
              value={range.from}
              onChange={(e) => setRange({ ...range, from: e.target.value })}
            />
            <Field
              label={tr('Até', 'To')}
              name="to"
              type="date"
              value={range.to}
              onChange={(e) => setRange({ ...range, to: e.target.value })}
              error={rangeError}
            />
          </>
        )}
        <Select
          label={tr('Ordenar', 'Sort')}
          value={sort}
          onChange={(e) => setSort(e.target.value as Sort)}
        >
          {SORTS.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </Select>
      </section>

      {!rangeError && (
        <QueryStatus query={list}>
          {rows.length === 0 ? (
            <div className="flex flex-col items-start gap-3 rounded-lg border border-border bg-surface p-5">
              {filtered ? (
                <>
                  <p>
                    {tr('Nada encontrado com esses filtros.', 'Nothing found with these filters.')}
                  </p>
                  <Button variant="secondary" onClick={clearFilters}>
                    {tr('Limpar filtros', 'Clear filters')}
                  </Button>
                </>
              ) : (
                <>
                  <p>{tr('Nenhum lançamento neste mês.', 'No transactions this month.')}</p>
                  <Button onClick={() => launch.open()}>{tr('Lançar', 'Add')}</Button>
                </>
              )}
            </div>
          ) : (
            <>
              <ul
                aria-label={tr('Lançamentos', 'Transactions')}
                className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-surface"
              >
                {rows.map((t) => (
                  <TransactionRow
                    key={t.id}
                    transaction={t}
                    categoryName={t.category_id ? names.get(t.category_id) : undefined}
                    afterClosing={afterClosing(t, closings)}
                    onOpen={() => launch.open(t)}
                  />
                ))}
              </ul>
              {list.hasNextPage && (
                <Button
                  variant="secondary"
                  busy={list.isFetchingNextPage}
                  onClick={() => void list.fetchNextPage()}
                >
                  {tr('Carregar mais', 'Load more')}
                </Button>
              )}
            </>
          )}
        </QueryStatus>
      )}
    </main>
  );
}
