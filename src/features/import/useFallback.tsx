import { useState } from 'react';
import { Select } from '../../components/Select';
import { tr } from '../../lib/i18n';
import { useCategories } from '../categories/api';
import { missingCategories } from './api';
import type { ImportRow } from './mapping';

/** Categorias novas e o destino dos gastos sem categoria, iguais nos dois tipos de planilha. */
export function useFallback(rows: Pick<ImportRow, 'kind' | 'categoryName'>[]) {
  const [chosen, setChosen] = useState('');
  const categories = useCategories().data ?? [];
  const active = categories.filter((c) => !c.archived_at);
  const fallbackId = chosen || active.at(-1)?.id || '';
  const needed = rows.some((r) => r.kind === 'expense' && !r.categoryName);
  const created = missingCategories(rows, categories);
  return {
    fallbackId,
    blocked: needed && !fallbackId,
    fields: (
      <>
        {created.length > 0 && (
          <p className="text-sm text-muted">
            {tr('Categorias novas: ', 'New categories: ')}
            {created.join(', ')}.
          </p>
        )}
        {needed && (
          <Select
            label={tr('Gastos sem categoria vão para', 'Expenses without a category go to')}
            value={fallbackId}
            onChange={(e) => setChosen(e.target.value)}
          >
            {active.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>
        )}
      </>
    ),
  };
}
