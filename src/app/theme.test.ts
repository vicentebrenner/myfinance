import { beforeEach, describe, expect, it } from 'vitest';
import { applyTheme, readThemePref } from './theme';

describe('theme', () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.classList.remove('dark');
  });

  it('is light unless the person chose dark', () => {
    expect(readThemePref()).toBe('light');
    localStorage.setItem('myfinance.theme', 'system');
    expect(readThemePref()).toBe('light');
    localStorage.setItem('myfinance.theme', 'dark');
    expect(readThemePref()).toBe('dark');
  });

  it('applyTheme persists and toggles the html class', () => {
    applyTheme('dark');
    expect(localStorage.getItem('myfinance.theme')).toBe('dark');
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    applyTheme('light');
    expect(document.documentElement.classList.contains('dark')).toBe(false);
  });
});
