import { useState } from 'react';
import { Button } from '../../components/Button';
import { DateField } from '../../components/DateField';
import { Icon } from '../../components/Icon';
import { Segmented } from '../../components/Segmented';
import { Select } from '../../components/Select';
import { usePopover } from '../../components/usePopover';
import { formatDate } from '../../lib/dates';
import { tr } from '../../lib/i18n';
import { useCategories } from '../categories/api';
import type { Sort } from './useTransactionList';

export interface ListFilters {
  search: string;
  kind: 'all' | 'expense' | 'income';
  categoryId: string;
  range: { from: string; to: string } | null;
  sort: Sort;
}

const SORTS: { value: Sort; label: string }[] = [
  { value: 'date_desc', label: tr('Mais recentes', 'Newest') },
  { value: 'date_asc', label: tr('Mais antigos', 'Oldest') },
  { value: 'amount_desc', label: tr('Maior valor', 'Highest amount') },
  { value: 'amount_asc', label: tr('Menor valor', 'Lowest amount') },
];

/** Uma barra só: pesquisa, tipo e o painel "Filtros". Filtro ligado vira etiqueta que dá para tirar. */
export function FilterBar({
  filters,
  onChange,
  defaultRange,
  rangeError,
}: {
  filters: ListFilters;
  onChange: (changes: Partial<ListFilters>) => void;
  defaultRange: { from: string; to: string };
  rangeError: string | undefined;
}) {
  const [open, setOpen] = useState(false);
  const root = usePopover<HTMLDivElement>(open, () => setOpen(false));
  const categories = useCategories().data ?? [];
  const { range, sort } = filters;
  const category = categories.find((c) => c.id === filters.categoryId);
  const tags = [
    category && { label: category.name, clear: { categoryId: '' } },
    range &&
      !rangeError && {
        label: tr(
          `${formatDate(range.from)} a ${formatDate(range.to)}`,
          `${formatDate(range.from)} to ${formatDate(range.to)}`,
        ),
        clear: { range: null },
      },
    sort !== 'date_desc' && {
      label: SORTS.find((s) => s.value === sort)!.label,
      clear: { sort: 'date_desc' as const },
    },
  ].filter((t) => !!t);

  return (
    <section aria-label={tr('Filtros', 'Filters')} className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative min-w-56 flex-1">
          <Icon
            name="search"
            className="pointer-events-none absolute inset-y-0 left-4 my-auto size-5 text-muted"
          />
          <input
            type="search"
            aria-label={tr('Pesquisar', 'Search')}
            placeholder={tr('Pesquisar', 'Search')}
            value={filters.search}
            onChange={(e) => onChange({ search: e.target.value })}
            className="min-h-11 w-full rounded-full bg-surface pr-4 pl-11 shadow-card placeholder:text-muted"
          />
        </div>
        <Segmented
          label={tr('Tipo', 'Type')}
          value={filters.kind}
          options={[
            { value: 'all', label: tr('Todos', 'All') },
            { value: 'expense', label: tr('Gastos', 'Expenses') },
            { value: 'income', label: tr('Entradas', 'Income') },
          ]}
          onChange={(kind) => onChange({ kind })}
        />
        <div ref={root} className="relative">
          <Button
            variant="secondary"
            icon="filter"
            aria-expanded={open}
            onClick={() => setOpen(!open)}
          >
            {tr('Filtros', 'Filters')}
          </Button>
          {open && (
            <div
              role="group"
              aria-label={tr('Mais filtros', 'More filters')}
              className="fixed inset-x-0 bottom-0 z-40 flex max-h-[85dvh] animate-sheet flex-col gap-4 overflow-y-auto rounded-t-3xl bg-surface p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-float ring-1 ring-border md:absolute md:inset-x-auto md:top-full md:right-0 md:bottom-auto md:mt-2 md:w-80 md:animate-pop md:rounded-3xl"
            >
              <Select
                label={tr('Categoria', 'Category')}
                value={filters.categoryId}
                onChange={(e) => onChange({ categoryId: e.target.value })}
              >
                <option value="">{tr('Todas', 'All')}</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.archived_at ? tr(`${c.name} (arquivada)`, `${c.name} (archived)`) : c.name}
                  </option>
                ))}
              </Select>
              <Select
                label={tr('Período', 'Period')}
                value={range ? 'range' : 'month'}
                onChange={(e) =>
                  onChange({ range: e.target.value === 'range' ? defaultRange : null })
                }
              >
                <option value="month">{tr('Mês', 'Month')}</option>
                <option value="range">{tr('Intervalo', 'Range')}</option>
              </Select>
              {range && (
                <>
                  <DateField
                    label={tr('De', 'From')}
                    name="from"
                    value={range.from}
                    onChange={(from) => onChange({ range: { ...range, from } })}
                  />
                  <DateField
                    label={tr('Até', 'To')}
                    name="to"
                    value={range.to}
                    onChange={(to) => onChange({ range: { ...range, to } })}
                    error={rangeError}
                  />
                </>
              )}
              <Select
                label={tr('Ordenar', 'Sort')}
                value={sort}
                onChange={(e) => onChange({ sort: e.target.value as Sort })}
              >
                {SORTS.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </Select>
              <Button onClick={() => setOpen(false)}>{tr('Pronto', 'Done')}</Button>
            </div>
          )}
        </div>
      </div>
      {tags.length > 0 && (
        <ul aria-label={tr('Filtros ligados', 'Active filters')} className="flex flex-wrap gap-2">
          {tags.map((t) => (
            <li key={t.label}>
              <button
                type="button"
                aria-label={tr(`Tirar filtro: ${t.label}`, `Remove filter: ${t.label}`)}
                onClick={() => onChange(t.clear)}
                className="flex min-h-9 items-center gap-1.5 rounded-full bg-primary-soft pr-2.5 pl-4 text-sm font-medium text-primary"
              >
                {t.label}
                <Icon name="close" className="size-4" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
