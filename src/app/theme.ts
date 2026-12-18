export type ThemePref = 'light' | 'dark';

export const THEME_KEY = 'myfinance.theme';

/** Claro é o padrão, qualquer que seja o tema do sistema. */
export function readThemePref(): ThemePref {
  return localStorage.getItem(THEME_KEY) === 'dark' ? 'dark' : 'light';
}

export function applyTheme(pref: ThemePref): void {
  localStorage.setItem(THEME_KEY, pref);
  document.documentElement.classList.toggle('dark', pref === 'dark');
}
