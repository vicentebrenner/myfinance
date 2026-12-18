// CSV para abrir certo no Excel em português (seção 7.14): UTF-8 com BOM, `;` e vírgula decimal.
// Em inglês, vírgula entre os campos e ponto decimal.

import { lang } from '../../lib/i18n';

const SEPARATOR = lang === 'en' ? ',' : ';';
const DECIMAL = lang === 'en' ? '.' : ',';

type Cell = string | number | null;

// Texto que começa assim vira fórmula no Excel: ganha um apóstrofo na frente.
const FORMULA_START = /^[=+\-@\t\r]/;

function cell(value: Cell): string {
  if (value === null) return '';
  if (typeof value === 'number') return String(value);
  const text = FORMULA_START.test(value) ? `'${value}` : value;
  return text.includes(SEPARATOR) || /["\r\n]/.test(text)
    ? `"${text.replaceAll('"', '""')}"`
    : text;
}

export function toCsv(header: string[], rows: Cell[][]): string {
  const lines = [header, ...rows].map((row) => row.map(cell).join(SEPARATOR));
  return `\uFEFF${lines.join('\r\n')}\r\n`;
}

/** Centavos em texto com vírgula decimal (ponto, em inglês) e sem separador de milhar: 123456 → "1234,56". */
export function centsToCsv(cents: number): string {
  const abs = Math.abs(cents);
  const text = `${Math.floor(abs / 100)}${DECIMAL}${String(abs % 100).padStart(2, '0')}`;
  return cents < 0 ? `-${text}` : text;
}
