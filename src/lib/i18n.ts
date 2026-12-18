export type Lang = 'pt' | 'en';

export const LANG_KEY = 'myfinance.lang';

/** Idioma escolhido antes neste navegador; sem escolha, o do próprio navegador. */
export function detectLang(saved: string | null, browser: string): Lang {
  if (saved === 'pt' || saved === 'en') return saved;
  return browser.toLowerCase().startsWith('pt') ? 'pt' : 'en';
}

// Fixo até a página recarregar: textos fora dos componentes (schemas, listas) também dependem dele.
export const lang: Lang =
  typeof localStorage === 'undefined'
    ? 'pt'
    : detectLang(localStorage.getItem(LANG_KEY), navigator.language);

export const LOCALE = lang === 'en' ? 'en-US' : 'pt-BR';

/** O texto no idioma atual. */
export function tr(pt: string, en: string): string {
  return lang === 'en' ? en : pt;
}

/** Troca o idioma neste navegador e recarrega a página. */
export function switchLang(next: Lang): void {
  localStorage.setItem(LANG_KEY, next);
  window.location.reload();
}
