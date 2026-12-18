import { chip } from '../../components/chip';
import { useCategories } from '../categories/api';
import { CategoriesNotice } from '../categories/CategoriesNotice';
import { tr } from '../../lib/i18n';

/** Categorias ativas como botões de rádio; a atual aparece mesmo arquivada. */
export function CategoryChoice({
  idPrefix,
  current,
  error,
}: {
  idPrefix: string;
  current?: string | null | undefined;
  error?: string | undefined;
}) {
  const categories = useCategories();
  const options = (categories.data ?? []).filter((c) => !c.archived_at || c.id === current);
  const errorId = `${idPrefix}-category-error`;
  return (
    <fieldset className="flex flex-col gap-2" aria-describedby={error ? errorId : undefined}>
      <legend className="mb-1 text-sm font-medium">{tr('Categoria', 'Category')}</legend>
      <CategoriesNotice query={categories} count={options.length} />
      {options.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {options.map((c) => (
            <label key={c.id} className={chip}>
              <input
                type="radio"
                name="category_id"
                value={c.id}
                defaultChecked={c.id === current}
                className="sr-only"
              />
              {c.name}
            </label>
          ))}
        </div>
      )}
      {error && (
        <p id={errorId} className="text-sm text-danger">
          {error}
        </p>
      )}
    </fieldset>
  );
}
