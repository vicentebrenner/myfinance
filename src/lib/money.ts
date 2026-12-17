export const MAX_CENTS = 1_000_000_000;

const GROUPED = /^\d{1,3}(\.\d{3})*(,\d{1,2})?$/;
const PLAIN = /^\d+(,\d{1,2})?$/;

const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

/** Texto digitado em reais → centavos inteiros. `null` se inválido, ≤ 0 ou acima do máximo. */
export function parseBRL(input: string): number | null {
  const text = input.replace(/R\$/g, '').replace(/\s/g, '');
  if (!GROUPED.test(text) && !PLAIN.test(text)) return null;
  const [integer = '', decimals = ''] = text.replace(/\./g, '').split(',');
  const cents = Number(integer + decimals.padEnd(2, '0'));
  if (cents <= 0 || cents > MAX_CENTS) return null;
  return cents;
}

/** Centavos → "R$ 1.234,56". */
export function formatBRL(cents: number): string {
  return brl.format(cents / 100);
}

/** Centavos → texto para editar no campo, "1.234,56" (sem "R$"). */
export function centsToInput(cents: number): string {
  return formatBRL(cents).replace(/^R\$\s*/, '');
}
