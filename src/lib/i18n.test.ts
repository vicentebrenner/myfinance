import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { detectLang, LANG_KEY } from './i18n';

describe('detectLang', () => {
  it('keeps the saved choice and falls back to the browser', () => {
    expect(detectLang('en', 'pt-BR')).toBe('en');
    expect(detectLang('pt', 'en-US')).toBe('pt');
    expect(detectLang(null, 'pt-PT')).toBe('pt');
    expect(detectLang(null, 'en-US')).toBe('en');
    expect(detectLang('xx', 'de-DE')).toBe('en');
  });
});

describe('in English', () => {
  beforeEach(() => {
    localStorage.setItem(LANG_KEY, 'en');
    vi.resetModules();
  });
  afterEach(() => {
    localStorage.setItem(LANG_KEY, 'pt');
    vi.resetModules();
  });

  it('reads and writes amounts with a decimal point', async () => {
    const { centsToInput, formatMoney, parseMoney } = await import('./money');
    expect(formatMoney(123456)).toBe('R$1,234.56');
    expect(centsToInput(123456)).toBe('1,234.56');
    expect(parseMoney('1,234.56')).toBe(123456);
    expect(parseMoney('12.5')).toBe(1250);
    expect(parseMoney('12,50')).toBeNull();
  });

  it('writes dates and months in English', async () => {
    const dates = await import('./dates');
    expect(dates.formatMonth('2027-01-01')).toBe('January 2027');
    expect(dates.monthInText('2027-01-01')).toBe('January 2027');
    expect(dates.formatDayMonth('2027-02-09')).toBe('Feb 9');
    expect(dates.formatDate('2027-02-09')).toBe('Feb 9, 2027');
  });

  it('exports CSV with commas and a decimal point', async () => {
    const { centsToCsv, toCsv } = await import('../features/export/csv');
    expect(toCsv(['a', 'b'], [['x,y', centsToCsv(123456)]])).toBe('\uFEFFa,b\r\n"x,y",1234.56\r\n');
  });

  it('shows the messages in English', async () => {
    const { errorMessage } = await import('./errors');
    expect(errorMessage({ message: 'goal_archived' })).toBe('This goal is closed.');
  });
});
