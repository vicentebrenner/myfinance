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

const SORTS: { value: Sort; label: string }[] = [
  { value: 'date_desc', label: 'Mais recentes' },
  { value: 'date_asc', label: 'Mais antigos' },
  { value: 'amount_desc', label: 'Maior valor' },
  { value: 'amount_asc', label: 'Menor valor' },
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
        ? 'Preencha as duas datas.'
        : range.from > range.to
          ? 'A data inicial precisa vir antes da final.'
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
        <h1 className="text-2xl font-semibold">Lançamentos</h1>
        {period === 'month' && <MonthPicker month={month} onChange={setMonth} />}
      </div>

      <section aria-label="Filtros" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <Field
          label="Pesquisar"
          name="search"
          type="search"
          value={searchText}
          onChange={(e) => setSearchText(e.target.value)}
        />
        <Select label="Tipo" value={kind} onChange={(e) => setKind(e.target.value as typeof kind)}>
          <option value="">Todos</option>
          <option value="expense">Gastos</option>
          <option value="income">Entradas</option>
        </Select>
        <Select
          label="Categoria"
          value={categoryId}
          onChange={(e) => setCategoryId(e.target.value)}
        >
          <option value="">Todas</option>
          {categories.data?.map((c) => (
            <option key={c.id} value={c.id}>
              {c.archived_at ? `${c.name} (arquivada)` : c.name}
            </option>
          ))}
        </Select>
        <Select
          label="Período"
          value={period}
          onChange={(e) => {
            setPeriod(e.target.value as typeof period);
            setRange({ from: month, to: lastDayOf(month) });
          }}
        >
          <option value="month">Mês</option>
          <option value="range">Intervalo</option>
        </Select>
        {period === 'range' && (
          <>
            <Field
              label="De"
              name="from"
              type="date"
              value={range.from}
              onChange={(e) => setRange({ ...range, from: e.target.value })}
            />
            <Field
              label="Até"
              name="to"
              type="date"
              value={range.to}
              onChange={(e) => setRange({ ...range, to: e.target.value })}
              error={rangeError}
            />
          </>
        )}
        <Select label="Ordenar" value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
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
                  <p>Nada encontrado com esses filtros.</p>
                  <Button variant="secondary" onClick={clearFilters}>
                    Limpar filtros
                  </Button>
                </>
              ) : (
                <>
                  <p>Nenhum lançamento neste mês.</p>
                  <Button onClick={() => launch.open()}>Lançar</Button>
                </>
              )}
            </div>
          ) : (
            <>
              <ul
                aria-label="Lançamentos"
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
                  Carregar mais
                </Button>
              )}
            </>
          )}
        </QueryStatus>
      )}
    </main>
  );
}
