import type { Category } from './api';

export type CategorySort = 'mine' | 'az' | 'recent' | 'used';

const KEY = 'myfinance.category-sort';

export function readCategorySort(): CategorySort {
  const saved = localStorage.getItem(KEY);
  return saved === 'az' || saved === 'recent' || saved === 'used' ? saved : 'mine';
}

export function saveCategorySort(sort: CategorySort): void {
  localStorage.setItem(KEY, sort);
}

/** A lista já vem do banco na ordem da pessoa. `usage`: quantos lançamentos por categoria. */
export function sortCategories(
  list: Category[],
  sort: CategorySort,
  usage: ReadonlyMap<string, number> = new Map(),
): Category[] {
  if (sort === 'mine') return list;
  const compare: Record<Exclude<CategorySort, 'mine'>, (a: Category, b: Category) => number> = {
    az: (a, b) => a.name.localeCompare(b.name),
    recent: (a, b) => b.created_at.localeCompare(a.created_at),
    used: (a, b) => (usage.get(b.id) ?? 0) - (usage.get(a.id) ?? 0),
  };
  return [...list].sort(compare[sort]);
}
