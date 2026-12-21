import { describe, expect, it } from 'vitest';
import { centsToInput, formatMoney, MAX_CENTS, parseMoney } from './money';

describe('parseMoney', () => {
  it.each([
    ['1.234,56', 123456],
    ['1234,56', 123456],
    ['0,5', 50],
    ['10', 1000],
    ['R$ 1.000', 100000],
    [' 12,3 ', 1230],
    ['10.000.000,00', MAX_CENTS],
    ['59.99', 5999],
    ['12.5', 1250],
    ['1,234.56', 123456],
  ])('parseMoney(%s) = %d', (input, cents) => expect(parseMoney(input)).toBe(cents));

  it.each(['', 'abc', '1,234', '-5', '0', '0,00', '10.000.000,01', '1.23,4', '12,3,4'])(
    'parseMoney(%s) = null',
    (input) => expect(parseMoney(input)).toBeNull(),
  );

  it('never uses floating point for 0,1 + 0,2', () => {
    expect(parseMoney('0,1')! + parseMoney('0,2')!).toBe(parseMoney('0,3'));
  });
});

describe('formatMoney', () => {
  it('uses pt-BR currency format', () => {
    expect(formatMoney(123456)).toBe('R$ 1.234,56');
    expect(formatMoney(5)).toBe('R$ 0,05');
  });
});

describe('centsToInput', () => {
  it('gives the text to edit, which parses back to the same cents', () => {
    expect(centsToInput(9990)).toBe('99,90');
    expect(centsToInput(123456)).toBe('1.234,56');
    expect(parseMoney(centsToInput(123456))).toBe(123456);
  });
});
