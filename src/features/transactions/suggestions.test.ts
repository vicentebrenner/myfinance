import { describe, expect, it } from 'vitest';
import { frequentExpenses } from './suggestions';

const row = (description: string | null, amount_cents: number, category_id = 'c1') => ({
  description,
  amount_cents,
  category_id,
});

describe('frequentExpenses', () => {
  it('keeps what repeats, most frequent first, with the latest amount', () => {
    const rows = [
      row('Uber', 2350),
      row('mercado ', 9000),
      row('Uber', 1800),
      row('Cinema', 6000),
      row('Mercado', 7000),
      row('Mercado', 5000),
    ];
    expect(frequentExpenses(rows)).toEqual([
      { description: 'mercado', category_id: 'c1', amount_cents: 9000 },
      { description: 'Uber', category_id: 'c1', amount_cents: 2350 },
    ]);
  });

  it('ignores rows without a description and does not mix categories', () => {
    expect(
      frequentExpenses([row(null, 1), row(null, 1), row('Uber', 1, 'a'), row('Uber', 1, 'b')]),
    ).toEqual([]);
  });
});
