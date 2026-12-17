import { describe, expect, it } from 'vitest';
import { formatBRL } from '../../lib/money';
import { compareText } from './compareText';

describe('compareText', () => {
  it('says how much went up or down against the previous month', () => {
    expect(compareText(15000, 3000, 'de gastos', '2026-12-01')).toBe(
      `↑ ${formatBRL(12000)} de gastos vs dezembro`,
    );
    expect(compareText(1000, 3000, 'de entradas', '2026-12-01')).toBe(
      `↓ ${formatBRL(2000)} de entradas vs dezembro`,
    );
    expect(compareText(3000, 3000, 'de entradas', '2026-12-01')).toBeNull();
  });
});
