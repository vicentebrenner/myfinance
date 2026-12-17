import { beforeEach, describe, expect, it } from 'vitest';
import { applyTheme, resolveTheme, type ThemePref } from './theme';

describe('theme', () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.classList.remove('dark');
  });

  it.each([
    ['system', true, 'dark'],
    ['system', false, 'light'],
    ['light', true, 'light'],
    ['dark', false, 'dark'],
  ])('resolveTheme(%s, %s) = %s', (pref, sys, out) =>
    expect(resolveTheme(pref as ThemePref, sys as boolean)).toBe(out),
  );

  it('applyTheme persists and toggles the html class', () => {
    applyTheme('dark');
    expect(localStorage.getItem('myfinance.theme')).toBe('dark');
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    applyTheme('light');
    expect(document.documentElement.classList.contains('dark')).toBe(false);
  });
});
