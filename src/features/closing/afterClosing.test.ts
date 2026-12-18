import { describe, expect, it } from 'vitest';
import { afterClosing } from './afterClosing';

const closing = {
  user_id: 'u',
  month: '2027-01-01',
  status: 'closed' as const,
  closed_at: '2027-02-02T12:00:00Z',
  closing_adjustments: [{ category_id: 'mercado' }],
};
const t = (category_id: string | null, created_at: string, occurred_on = '2027-01-20') => ({
  kind: 'expense' as const,
  category_id,
  created_at,
  occurred_on,
});

describe('afterClosing', () => {
  it('marks an entry added after closing in an adjusted category', () => {
    expect(afterClosing(t('mercado', '2027-02-03T00:00:00Z'), [closing])).toBe(true);
  });
  it('ignores entries before closing, other categories, other months and reopened months', () => {
    expect(afterClosing(t('mercado', '2027-01-20T00:00:00Z'), [closing])).toBe(false);
    expect(afterClosing(t('lazer', '2027-02-03T00:00:00Z'), [closing])).toBe(false);
    expect(afterClosing(t('mercado', '2027-02-03T00:00:00Z', '2027-02-01'), [closing])).toBe(false);
    expect(
      afterClosing(t('mercado', '2027-02-03T00:00:00Z'), [{ ...closing, status: 'reopened' }]),
    ).toBe(false);
  });
});
