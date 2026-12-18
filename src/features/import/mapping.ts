import { lang, tr } from '../../lib/i18n';
import { MAX_CENTS } from '../../lib/money';
import type { Cell } from '../../lib/xlsx';

export const FIELDS = ['date', 'amount', 'description', 'category', 'kind'] as const;
export type ImportField = (typeof FIELDS)[number];
/** Número da coluna de cada campo; -1 quando o arquivo não tem. */
export type Mapping = Record<ImportField, number>;

export interface ImportRow {
  /** Linha no arquivo, para a pessoa achar. */
  line: number;
  occurred_on: string;
  kind: 'expense' | 'income';
  amount_cents: number;
  description: string | null;
  categoryName: string | null;
}

export const plain = (text: string) =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase();

const HEADERS: Record<ImportField, RegExp> = {
  date: /^(data|date|dia|day)/,
  amount: /^(valor|amount|value|preco|total|quantia|price)/,
  description: /^(descri|hist|nome|name|titulo|title|lancamento|estabelec|detalh|memo)/,
  category: /^(categ|grupo|group)/,
  kind: /^(tipo|type|natureza)/,
};

function guess(row: Cell[]): Mapping {
  const names = row.map((c) => plain(String(c ?? '')));
  const at = (f: ImportField) => names.findIndex((n) => HEADERS[f].test(n));
  return {
    date: at('date'),
    amount: at('amount'),
    description: at('description'),
    category: at('category'),
    kind: at('kind'),
  };
}

/** Acha a linha do cabeçalho (extrato costuma ter linhas antes) e palpita as colunas. */
export function guessMapping(rows: Cell[][]): { headerRow: number; mapping: Mapping } {
  for (let i = 0; i < Math.min(rows.length, 15); i++) {
    const mapping = guess(rows[i]!);
    if (mapping.date >= 0 && mapping.amount >= 0) return { headerRow: i, mapping };
  }
  return { headerRow: 0, mapping: guess(rows[0] ?? []) };
}

/** "R$ 1.234,56", "1,234.56", "-50" ou "(50,00)" em centavos com sinal; `null` se não for valor. */
export function parseAmount(cell: Cell): number | null {
  if (typeof cell === 'number') return Math.round(cell * 100);
  if (typeof cell !== 'string') return null;
  const negative = /^\s*\(.*\)\s*$|[-−]/.test(cell);
  const text = cell.replace(/[^\d.,]/g, '');
  if (!/\d/.test(text)) return null;
  // O último separador com 1 ou 2 casas depois é o decimal; o resto é milhar.
  const match = /^([\d.,]*?)(?:[.,](\d{1,2}))?$/.exec(text)!;
  const whole = match[1]!.replace(/[.,]/g, '') || '0';
  const cents = Number(whole) * 100 + Number((match[2] ?? '').padEnd(2, '0'));
  return negative ? -cents : cents;
}

const SLASHED = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4}|\d{2})\b/;

/** Dia antes do mês? Decide pelo arquivo inteiro; na dúvida, pelo idioma. */
export function isDayFirst(cells: Cell[]): boolean {
  let dayFirst = lang !== 'en';
  for (const cell of cells) {
    const match = typeof cell === 'string' && SLASHED.exec(cell.trim());
    if (!match) continue;
    if (Number(match[1]) > 12) return true;
    if (Number(match[2]) > 12) dayFirst = false;
  }
  return dayFirst;
}

export function parseDate(cell: Cell, dayFirst: boolean): string | null {
  if (cell instanceof Date) return cell.toISOString().slice(0, 10);
  if (typeof cell !== 'string') return null;
  const text = cell.trim();
  const slashed = SLASHED.exec(text);
  let iso = /^\d{4}-\d{2}-\d{2}/.exec(text)?.[0];
  if (slashed) {
    const [day, month] = dayFirst ? [slashed[1]!, slashed[2]!] : [slashed[2]!, slashed[1]!];
    const year = slashed[3]!.length === 2 ? `20${slashed[3]}` : slashed[3]!;
    iso = `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
  }
  if (!iso) return null;
  const date = new Date(`${iso}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(iso) ? iso : null;
}

const INCOME = /^(entrada|receita|renda|income|credit|deposit|ganho|recebi)/;

/**
 * Linhas do arquivo → lançamentos. O tipo vem da coluna Tipo; sem ela, do sinal:
 * se houver valor negativo, positivo é entrada; se todos forem positivos, são gastos.
 */
export function buildRows(rows: Cell[][], headerRow: number, map: Mapping) {
  const data = rows
    .map((cells, i) => ({ cells, line: i + 1 }))
    .slice(headerRow + 1)
    .filter(({ cells }) => cells.some((c) => c !== null && c !== ''));
  const dayFirst = isDayFirst(data.map(({ cells }) => cells[map.date] ?? null));
  const signed = data.some(({ cells }) => (parseAmount(cells[map.amount] ?? null) ?? 0) < 0);
  const text = (cells: Cell[], at: number) => String(cells[at] ?? '').trim();

  const good: ImportRow[] = [];
  const bad: { line: number; reason: string }[] = [];
  for (const { cells, line } of data) {
    const occurred_on = parseDate(cells[map.date] ?? null, dayFirst);
    const cents = parseAmount(cells[map.amount] ?? null);
    if (!occurred_on) {
      bad.push({ line, reason: tr('data inválida', 'invalid date') });
      continue;
    }
    if (!cents || Math.abs(cents) > MAX_CENTS) {
      bad.push({ line, reason: tr('valor inválido', 'invalid amount') });
      continue;
    }
    const type = plain(text(cells, map.kind));
    const income = type ? INCOME.test(type) : signed && cents > 0;
    good.push({
      line,
      occurred_on,
      kind: income ? 'income' : 'expense',
      amount_cents: Math.abs(cents),
      description: text(cells, map.description).slice(0, 140) || null,
      categoryName: text(cells, map.category).slice(0, 40) || null,
    });
  }
  return { good, bad };
}

type Comparable = Pick<ImportRow, 'occurred_on' | 'amount_cents' | 'description'> & {
  kind: string;
};
const keyOf = (r: Comparable) =>
  [r.occurred_on, r.kind, r.amount_cents, plain(r.description ?? '')].join('|');

/** Posições das linhas que já existem na conta. Dois cafés iguais no arquivo não são repetição. */
export function findDuplicates(rows: Comparable[], existing: Comparable[]): Set<number> {
  const left = new Map<string, number>();
  for (const e of existing) left.set(keyOf(e), (left.get(keyOf(e)) ?? 0) + 1);
  const found = new Set<number>();
  rows.forEach((r, i) => {
    const n = left.get(keyOf(r)) ?? 0;
    if (n === 0) return;
    left.set(keyOf(r), n - 1);
    found.add(i);
  });
  return found;
}
