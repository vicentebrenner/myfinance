import { useCategories } from '../categories/api';
import { CategoryPicker } from '../categories/CategoryPicker';

/** Categorias ativas para escolher; a atual aparece mesmo arquivada. */
export function CategoryChoice({
  current,
  error,
}: {
  current?: string | null | undefined;
  error?: string | undefined;
}) {
  const options = (useCategories().data ?? []).filter((c) => !c.archived_at || c.id === current);
  return <CategoryPicker options={options} current={current} error={error} />;
}
