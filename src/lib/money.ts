import { lang, LOCALE } from './i18n';

export const MAX_CENTS = 1_000_000_000;

const GROUPED = /^\d{1,3}(\.\d{3})*(,\d{1,2})?$/;
const PLAIN = /^\d+(,\d{1,2})?$/;

const brl = new Intl.NumberFormat(LOCALE, { style: 'currency', currency: 'BRL' });

/** Texto digitado em reais → centavos inteiros. `null` se inválido, ≤ 0 ou acima do máximo. */
export function parseBRL(input: string): number | null {
  let text = input.replace(/R\$/g, '').replace(/\s/g, '');
  // Em inglês a vírgula separa o milhar e o ponto, os centavos.
  if (lang === 'en') text = text.replace(/[.,]/g, (c) => (c === '.' ? ',' : '.'));
  if (!GROUPED.test(text) && !PLAIN.test(text)) return null;
  const [integer = '', decimals = ''] = text.replace(/\./g, '').split(',');
  const cents = Number(integer + decimals.padEnd(2, '0'));
  if (cents <= 0 || cents > MAX_CENTS) return null;
  return cents;
}

/** Centavos → "R$ 1.234,56" (em inglês, "R$1,234.56"). */
export function formatBRL(cents: number): string {
  return brl.format(cents / 100);
}

/** Centavos → texto para editar no campo, "1.234,56" (sem "R$"). */
export function centsToInput(cents: number): string {
  return formatBRL(cents).replace(/^R\$\s*/, '');
}

/** Exemplo nos campos de valor. */
export const AMOUNT_PLACEHOLDER = lang === 'en' ? '0.00' : '0,00';
