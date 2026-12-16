export type ThemePref = 'system' | 'light' | 'dark';

export const THEME_KEY = 'myfinance.theme';

export function resolveTheme(pref: ThemePref, systemDark: boolean): 'light' | 'dark' {
  if (pref === 'system') return systemDark ? 'dark' : 'light';
  return pref;
}

function systemIsDark(): boolean {
  return (
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-color-scheme: dark)').matches
  );
}

export function readThemePref(): ThemePref {
  const saved = localStorage.getItem(THEME_KEY);
  return saved === 'light' || saved === 'dark' ? saved : 'system';
}

export function applyTheme(pref: ThemePref): void {
  localStorage.setItem(THEME_KEY, pref);
  const dark = resolveTheme(pref, systemIsDark()) === 'dark';
  document.documentElement.classList.toggle('dark', dark);
}
