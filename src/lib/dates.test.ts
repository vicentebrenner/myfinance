import { describe, expect, it, vi } from 'vitest';
import {
  addMonths,
  formatDayMonth,
  formatMonth,
  lastDayOf,
  monthInputToMonth,
  monthOf,
  monthToMonthInput,
  todaySP,
} from './dates';

describe('dates', () => {
  it('todaySP returns Sao Paulo date near UTC midnight', () => {
    expect(todaySP(new Date('2027-02-01T02:30:00Z'))).toBe('2027-01-31');
    expect(todaySP(new Date('2027-02-01T03:00:00Z'))).toBe('2027-02-01');
  });

  it('todaySP does not depend on how the locale formats a date', () => {
    // Se o formato de 'en-CA' mudar num navegador, o dia ainda sai em 'YYYY-MM-DD'.
    const format = vi
      .spyOn(Intl.DateTimeFormat.prototype as { format: unknown }, 'format', 'get')
      .mockReturnValue(() => '31/01/2027');
    try {
      expect(todaySP(new Date('2027-02-01T02:30:00Z'))).toBe('2027-01-31');
    } finally {
      format.mockRestore();
    }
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

  it('formatDayMonth and month input conversions', () => {
    expect(formatDayMonth('2027-02-09')).toBe('09/02');
    expect(monthInputToMonth('2027-03')).toBe('2027-03-01');
    expect(monthToMonthInput('2027-03-01')).toBe('2027-03');
  });
});

describe('addDays', () => {
  it('crosses month and year ends', async () => {
    const { addDays } = await import('./dates');
    expect(addDays('2027-01-28', 7)).toBe('2027-02-04');
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02');
  });
});
