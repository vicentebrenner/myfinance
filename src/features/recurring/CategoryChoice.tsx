import { Alert } from '../../components/Alert';
import { chip } from '../../components/chip';
import { errorMessage } from '../../lib/errors';
import { useCategories } from '../categories/api';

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
      <legend className="mb-1 text-sm font-medium">Categoria</legend>
      {categories.isError ? (
        <Alert tone="error">
          {errorMessage(categories.error)}{' '}
          <button type="button" className="underline" onClick={() => categories.refetch()}>
            Tentar de novo
          </button>
        </Alert>
      ) : (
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
