import { describe, expect, it } from 'vitest';
import {
  buildRows,
  findDuplicates,
  guessMapping,
  isDayFirst,
  parseAmount,
  parseDate,
} from './mapping';

describe('reading values', () => {
  it.each([
    ['R$ 1.234,56', 123456],
    ['1,234.56', 123456],
    ['1.234', 123400],
    ['-50', -5000],
    ['(50,5)', -5050],
    ['R$ -10,00', -1000],
    [12.34, 1234],
    ['abc', null],
    ['', null],
  ])('amount %s', (text, cents) => expect(parseAmount(text)).toBe(cents));

  it('dates in several formats, refusing days that do not exist', () => {
    expect(parseDate('05/02/2026', true)).toBe('2026-02-05');
    expect(parseDate('05/02/26', false)).toBe('2026-05-02');
    expect(parseDate('2026-02-05T10:00', true)).toBe('2026-02-05');
    expect(parseDate(new Date('2026-02-05T00:00:00Z'), true)).toBe('2026-02-05');
    expect(parseDate('31/02/2026', true)).toBeNull();
    expect(parseDate('ontem', true)).toBeNull();
  });

  it('finds out whether the day comes first by looking at the whole file', () => {
    expect(isDayFirst(['01/02/2026', '12/25/2026'])).toBe(false);
    expect(isDayFirst(['01/02/2026', '25/12/2026'])).toBe(true);
  });
});

it('skips the lines a bank statement has before the header', () => {
  expect(guessMapping([['Extrato de dezembro'], [], ['Data', 'Histórico', 'Valor (R$)']])).toEqual({
    headerRow: 2,
    mapping: { date: 0, amount: 2, description: 1, category: -1, kind: -1 },
  });
});

describe('buildRows', () => {
  const map = { date: 0, description: 1, amount: 2, category: -1, kind: -1 };

  it('uses the sign when the file has negative amounts, and says which lines failed', () => {
    const { good, bad } = buildRows(
      [
        ['data', 'desc', 'valor'],
        ['01/12/2026', 'Mercado', '-30,00'],
        ['02/12/2026', 'Salário', '1000,00'],
        ['x', 'y', '1'],
        ['03/12/2026', 'z', '0'],
        [null, ''],
      ],
      0,
      map,
    );
    expect(good.map((r) => [r.kind, r.amount_cents])).toEqual([
      ['expense', 3000],
      ['income', 100000],
    ]);
    expect(bad.map((b) => b.line)).toEqual([4, 5]);
  });

  it('treats everything as spending without signs, unless a type column says otherwise', () => {
    const rows = [
      ['data', 'desc', 'valor', 'tipo'],
      ['01/12/2026', 'a', '10', 'Gasto'],
      ['01/12/2026', 'b', '10', 'Entrada'],
    ];
    const kinds = (kind: number) => buildRows(rows, 0, { ...map, kind }).good.map((r) => r.kind);
    expect(kinds(-1)).toEqual(['expense', 'expense']);
    expect(kinds(3)).toEqual(['expense', 'income']);
  });
});

it('marks only as many duplicates as already exist', () => {
  const coffee = {
    occurred_on: '2026-12-01',
    kind: 'expense',
    amount_cents: 500,
    description: 'Café',
  };
  expect([...findDuplicates([coffee, coffee], [{ ...coffee, description: 'cafe' }])]).toEqual([0]);
});
