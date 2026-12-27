import { inputClass } from '../../components/inputClass';
import { tr } from '../../lib/i18n';
import { formatMoney } from '../../lib/money';
import type { Category } from '../categories/api';

/** Gastos do arquivo com o mesmo nome: uma escolha vale para todos. */
export interface Group {
  key: string;
  title: string;
  count: number;
  cents: number;
  categoryId: string;
  sure: boolean;
}

export function CategoryChoices({
  groups,
  categories,
  suggested,
  onChange,
}: {
  groups: Group[];
  categories: Category[];
  suggested: { id: string; name: string }[];
  onChange: (key: string, id: string) => void;
}) {
  return (
    <ul className="max-h-72 divide-y divide-border/70 overflow-y-auto rounded-2xl bg-fill/60 px-4">
      {groups.map((g) => (
        <li key={g.key} className="flex items-center gap-3 py-2 text-sm">
          <span className="min-w-0 flex-1">
            <span className="block font-medium wrap-anywhere">{g.title}</span>
            <span className="block text-muted tabular-nums">
              {g.count > 1 && `${g.count}× · `}
              {formatMoney(g.cents)}
            </span>
          </span>
          <select
            aria-label={tr(`Categoria de ${g.title}`, `Category for ${g.title}`)}
            value={g.categoryId}
            onChange={(e) => onChange(g.key, e.target.value)}
            className={`${inputClass} w-40! shrink-0 pr-9! ${g.categoryId ? '' : 'border-alert-text!'}`}
          >
            <option value="" disabled>
              {tr('Escolher', 'Choose')}
            </option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
            {suggested.length > 0 && (
              <optgroup label={tr('Criar categoria', 'Create a category')}>
                {suggested.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </optgroup>
            )}
          </select>
        </li>
      ))}
    </ul>
  );
}
