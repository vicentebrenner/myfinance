import { expect, it } from 'vitest';
import type { Category } from './api';
import { sortCategories } from './sortCategories';

const category = (id: string, name: string, created_at: string) =>
  ({ id, name, created_at }) as Category;
const list = [
  category('1', 'Mercado', '2026-01-01'),
  category('2', 'Água', '2026-03-01'),
  category('3', 'Lazer', '2026-02-01'),
];
const ids = (sorted: Category[]) => sorted.map((c) => c.id).join('');

it('sorts by name, newest or most used, and keeps the own order by default', () => {
  expect(ids(sortCategories(list, 'mine'))).toBe('123');
  expect(ids(sortCategories(list, 'az'))).toBe('231');
  expect(ids(sortCategories(list, 'recent'))).toBe('231');
  expect(
    ids(
      sortCategories(
        list,
        'used',
        new Map([
          ['3', 5],
          ['2', 1],
        ]),
      ),
    ),
  ).toBe('321');
});
