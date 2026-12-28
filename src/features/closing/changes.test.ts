import { expect, it } from 'vitest';
import type { BudgetRow } from '../budget/api';
import { biggestChanges } from './changes';

const row = (category_id: string, spent_cents: number) =>
  ({ category_id, name: category_id, spent_cents, budget_cents: null }) as BudgetRow;

it('lists the biggest changes first, up or down, and skips the small ones', () => {
  const now = [row('mercado', 90000), row('lazer', 10000), row('saude', 5500)];
  const before = [
    row('mercado', 70000),
    row('lazer', 40000),
    row('saude', 5000),
    row('casa', 3000),
  ];
  expect(biggestChanges(now, before)).toEqual([
    { category_id: 'lazer', name: 'lazer', now: 10000, before: 40000 },
    { category_id: 'mercado', name: 'mercado', now: 90000, before: 70000 },
    { category_id: 'casa', name: 'casa', now: 0, before: 3000 },
  ]);
  expect(biggestChanges(now, before, 1)).toHaveLength(1);
});

it('says nothing when the previous month had no spending', () => {
  expect(biggestChanges([row('mercado', 90000)], [row('mercado', 0)])).toEqual([]);
});
