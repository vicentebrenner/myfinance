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
    expect(parseMoney('1,234')).toBe(123400);
    expect(parseMoney('1.234')).toBeNull();
  });

  it('accepts a decimal comma, the only separator on some phone keypads', async () => {
    const { parseMoney } = await import('./money');
    expect(parseMoney('59,99')).toBe(5999);
    expect(parseMoney('12,5')).toBe(1250);
    expect(parseMoney('1.234,56')).toBe(123456);
  });

  it('writes dates and months in English', async () => {
    const dates = await import('./dates');
    expect(dates.formatMonth('2027-01-01')).toBe('January 2027');
    expect(dates.monthInText('2027-01-01')).toBe('January 2027');
    expect(dates.formatDayMonth('2027-02-09')).toBe('Feb 9');
    expect(dates.formatDate('2027-02-09')).toBe('Feb 9, 2027');
  });

  it('shows the messages in English', async () => {
    const { errorMessage } = await import('./errors');
    expect(errorMessage({ message: 'goal_archived' })).toBe('This goal is closed.');
  });
});
