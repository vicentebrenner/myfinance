import { useId } from 'react';
import { Icon } from '../../components/Icon';
import { tr } from '../../lib/i18n';
import { useCategories, type Category } from './api';
import { CategoriesNotice } from './CategoriesNotice';
import { categoryIcon, colorLook } from './look';

/** Categorias em pílulas (rádio), com o ícone na cor de cada uma. */
export function CategoryPicker({
  options,
  current,
  error,
}: {
  options: Category[];
  current?: string | null | undefined;
  error?: string | undefined;
}) {
  const id = useId();
  const categories = useCategories();
  return (
    <fieldset className="flex flex-col gap-2" aria-describedby={error ? `${id}-error` : undefined}>
      <legend className="mb-1.5 text-sm font-medium">{tr('Categoria', 'Category')}</legend>
      <CategoriesNotice query={categories} count={options.length} />
      {options.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {options.map((c) => (
            <label
              key={c.id}
              className="flex min-h-11 cursor-pointer items-center gap-2 rounded-full bg-fill py-1 pr-4 pl-1.5 text-sm font-medium ring-inset transition has-checked:bg-primary-soft has-checked:text-primary has-checked:ring-2 has-checked:ring-primary has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-primary"
            >
              <input
                type="radio"
                name="category_id"
                value={c.id}
                defaultChecked={c.id === current}
                className="sr-only"
              />
              <span
                aria-hidden="true"
                className={`flex size-8 items-center justify-center rounded-full text-white dark:text-[#0b110e] ${colorLook(c.color).bg}`}
              >
                <Icon name={categoryIcon(c.icon)} className="size-4.5" />
              </span>
              {c.name}
            </label>
          ))}
        </div>
      )}
      {error && (
        <p id={`${id}-error`} className="text-sm text-danger">
          {error}
        </p>
      )}
    </fieldset>
  );
}
