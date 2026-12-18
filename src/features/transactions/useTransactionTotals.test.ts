import { expect, it } from 'vitest';
import { sumTransactions } from './useTransactionTotals';

it('adds up income, expenses and each category, biggest first', () => {
  expect(
    sumTransactions([
      { kind: 'income', amount_cents: 5000, category_id: null },
      { kind: 'expense', amount_cents: 100, category_id: 'a' },
      { kind: 'expense', amount_cents: 300, category_id: 'b' },
      { kind: 'expense', amount_cents: 50, category_id: 'a' },
    ]),
  ).toEqual({
    income: 5000,
    expense: 450,
    categories: [
      { id: 'b', cents: 300 },
      { id: 'a', cents: 150 },
    ],
  });
});
