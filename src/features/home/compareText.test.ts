import { expect, it } from 'vitest';
import { formatMoney } from '../../lib/money';
import { compareText } from './compareText';

it('says how much went up or down against the previous month', () => {
  expect(compareText(15000, 3000, '2026-12-01')).toBe(`↑ ${formatMoney(12000)} vs dezembro`);
  expect(compareText(1000, 3000, '2026-12-01')).toBe(`↓ ${formatMoney(2000)} vs dezembro`);
  expect(compareText(3000, 3000, '2026-12-01')).toBeNull();
});
