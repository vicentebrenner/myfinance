import { expect, it } from 'vitest';
import type { HistoryMonth } from './api';
import { highlights } from './highlights';

const month = (m: string, realized_cents: number, fixed_cents: number, variable_cents: number) =>
  ({ month: m, realized_cents, fixed_cents, variable_cents }) as HistoryMonth;

it('finds the best month and the average spending', () => {
  const result = highlights([
    month('2026-10-01', -100, 100, 200),
    month('2026-11-01', 500, 100, 0),
  ]);
  expect(result?.best.month).toBe('2026-11-01');
  expect(result?.averageSpent).toBe(200);
  expect(highlights([])).toBeNull();
});
