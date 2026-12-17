import { describe, expect, it } from 'vitest';
import { addMonths, formatMonth, lastDayOf, monthOf, todaySP } from './dates';

describe('dates', () => {
  it('todaySP returns Sao Paulo date near UTC midnight', () => {
    expect(todaySP(new Date('2027-02-01T02:30:00Z'))).toBe('2027-01-31');
    expect(todaySP(new Date('2027-02-01T03:00:00Z'))).toBe('2027-02-01');
  });

  it('monthOf and addMonths', () => {
    expect(monthOf('2027-01-31')).toBe('2027-01-01');
    expect(addMonths('2027-11-01', 3)).toBe('2028-02-01');
    expect(addMonths('2027-03-01', -3)).toBe('2026-12-01');
  });

  it('formatMonth and lastDayOf', () => {
    expect(formatMonth('2027-01-01')).toBe('Janeiro de 2027');
    expect(lastDayOf('2027-02-01')).toBe('2027-02-28');
    expect(lastDayOf('2028-02-01')).toBe('2028-02-29');
    expect(lastDayOf('2027-12-01')).toBe('2027-12-31');
  });
});
