import { lang, LOCALE } from './i18n';

export const MAX_CENTS = 1_000_000_000;

const GROUPED = /^\d{1,3}(\.\d{3})*(,\d{1,2})?$/;
const PLAIN = /^\d+(,\d{1,2})?$/;

export const CURRENCIES = ['BRL', 'USD', 'EUR', 'GBP'] as const;
export type Currency = (typeof CURRENCIES)[number];

export const CURRENCY_KEY = 'myfinance.currency';

function readCurrency(): Currency {
  const saved = typeof localStorage === 'undefined' ? null : localStorage.getItem(CURRENCY_KEY);
  return CURRENCIES.find((c) => c === saved) ?? 'BRL';
}

/** Moeda da conta. Só muda símbolo e formato; como o idioma, fica fixa até a página recarregar. */
export const currency = readCurrency();

export function switchCurrency(next: Currency): void {
  localStorage.setItem(CURRENCY_KEY, next);
  window.location.reload();
}

const SYMBOLS: Record<Currency, string> = { BRL: 'R$', USD: '$', EUR: '€', GBP: '£' };
export const currencySymbol = SYMBOLS[currency];

const money = new Intl.NumberFormat(LOCALE, {
  style: 'currency',
  currency,
  currencyDisplay: 'narrowSymbol',
});
const plain = new Intl.NumberFormat(LOCALE, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Tira do texto digitado tudo que não faz parte de um valor. */
export function onlyAmount(input: string): string {
  return input.replace(/[^\d.,]/g, '');
}

const isAmount = (text: string) => GROUPED.test(text) || PLAIN.test(text);
const swapSeparators = (text: string) => text.replace(/[.,]/g, (c) => (c === '.' ? ',' : '.'));

/** Texto digitado → centavos inteiros. `null` se inválido, ≤ 0 ou acima do máximo. */
export function parseMoney(input: string): number | null {
  let text = input.replace(/R\$|[$€£]/g, '').replace(/\s/g, '');
  // Em inglês a vírgula separa o milhar e o ponto, os centavos.
  if (lang === 'en') text = swapSeparators(text);
  if (!isAmount(text)) {
    // O teclado do celular segue a região do aparelho, não o idioma do app.
    text = swapSeparators(text);
    if (!isAmount(text) || !text.includes(',')) return null;
  }
  const [integer = '', decimals = ''] = text.replace(/\./g, '').split(',');
  const cents = Number(integer + decimals.padEnd(2, '0'));
  if (cents <= 0 || cents > MAX_CENTS) return null;
  return cents;
}

/** Centavos → "R$ 1.234,56" (em inglês, "R$1,234.56"). */
export function formatMoney(cents: number): string {
  return money.format(cents / 100);
}

/** Centavos → texto para editar no campo, "1.234,56" (sem o símbolo). */
export function centsToInput(cents: number): string {
  return plain.format(cents / 100);
}

export const AMOUNT_PLACEHOLDER = lang === 'en' ? '0.00' : '0,00';
