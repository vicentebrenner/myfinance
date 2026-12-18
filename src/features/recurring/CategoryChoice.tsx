import { useCategoryOptions } from '../categories/api';
import { CategoryPicker } from '../categories/CategoryPicker';

/** Categorias ativas para escolher; a atual aparece mesmo arquivada. */
export function CategoryChoice({
  current,
  error,
}: {
  current?: string | null | undefined;
  error?: string | undefined;
}) {
  return <CategoryPicker options={useCategoryOptions(current)} current={current} error={error} />;
}
