import { expect, it } from 'vitest';
import { findLaunched, split } from './installments';

it('splits a purchase, with the leftover cents in the first installment', () => {
  expect(split(10000, 3, '2026-12-31', 'Fone')).toEqual([
    { amount_cents: 3334, occurred_on: '2026-12-31', description: 'Fone (1/3)' },
    { amount_cents: 3333, occurred_on: '2027-01-31', description: 'Fone (2/3)' },
    { amount_cents: 3333, occurred_on: '2027-02-28', description: 'Fone (3/3)' },
  ]);
});

it('works without a description and fits the limit', () => {
  expect(split(200, 2, '2026-12-01', null)[0]!.description).toBe('(1/2)');
  expect(split(200, 2, '2026-12-01', 'a'.repeat(140))[0]!.description.length).toBeLessThan(141);
});

it('finds the installments that were already added by hand, once each', () => {
  const row = (occurred_on: string, amount_cents: number) => ({ occurred_on, amount_cents });
  const bill = [row('2026-12-12', 3333), row('2026-12-12', 3333), row('2026-12-20', 5000)];
  expect(findLaunched(bill, [row('2026-12-10', 3333), row('2026-12-10', 5000)])).toEqual([0]);
});
