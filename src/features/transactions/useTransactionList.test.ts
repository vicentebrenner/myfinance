import { describe, expect, it } from 'vitest';
import type { Transaction } from './api';
import { nextPageParam, PAGE_SIZE } from './useTransactionList';

const row = (id: string): Transaction => ({
  id,
  kind: 'expense',
  amount_cents: 1250,
  category_id: 'c1',
  occurred_on: '2027-01-31',
  description: null,
  warranty_until: null,
  card_id: null,
});

describe('nextPageParam', () => {
  it('a full page continues after its last row, by date or by amount', () => {
    const page = Array.from({ length: PAGE_SIZE }, (_, i) => row(`t${i}`));
    expect(nextPageParam(page, 'date_desc')).toEqual({
      p_after_date: '2027-01-31',
      p_after_id: `t${PAGE_SIZE - 1}`,
    });
    expect(nextPageParam(page, 'amount_asc')).toEqual({
      p_after_amount: 1250,
      p_after_id: `t${PAGE_SIZE - 1}`,
    });
  });

  it('a short page is the last one', () => {
    expect(PAGE_SIZE).toBe(50);
    const page = Array.from({ length: PAGE_SIZE - 1 }, (_, i) => row(`t${i}`));
    expect(nextPageParam(page, 'date_desc')).toBeUndefined();
  });
});
