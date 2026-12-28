import { lang, tr } from '../../lib/i18n';
import { MAX_CENTS } from '../../lib/money';
import type { Cell } from '../../lib/xlsx';

export const FIELDS = ['date', 'amount', 'description', 'category', 'kind'] as const;
export type ImportField = (typeof FIELDS)[number];
/** Número da coluna de cada campo; -1 quando o arquivo não tem. `credit`: extrato com entrada e saída em colunas separadas. */
export type Mapping = Record<ImportField, number> & {
  credit?: number;
  /** Código do lançamento no banco, só no OFX. */
  id?: number;
};

export interface Table {
  sheet: string | null;
  rows: Cell[][];
  /** -1 quando a tabela começa sem cabeçalho. */
  headerRow: number;
}

/** Nas faturas de cartão, o positivo é gasto; no extrato da conta, é entrada. */
export type Positive = 'income' | 'expense';

export interface ImportRow {
  /** Linha no arquivo, para a pessoa achar (com a aba, se houver mais de uma). */
  line: string;
  occurred_on: string;
  kind: 'expense' | 'income';
  amount_cents: number;
  description: string | null;
  categoryName: string | null;
  external_id: string | null;
}

export const plain = (text: string) =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase();

export const HEADERS: Record<ImportField, RegExp> = {
  date: /^(data|date|dia|day)/,
  amount: /^(valor|amount|value|preco|total|quantia|price)/,
  description: /^(descri|hist|nome|name|titulo|title|lancamento|estabelec|detalh|memo)/,
  category: /^(categ|grupo|group)/,
  kind: /^(tipo|type|natureza)/,
};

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

export const INCOME = /^(entrada|receita|renda|income|credit|deposit|ganho|recebi|salari)/;

/** Linhas das tabelas em lançamentos. Sem a coluna Tipo, vale o sinal: se há negativos, o positivo é `positive`. */
export function buildRows(tables: Table[], map: Mapping, positive: Positive = 'income') {
  const data = tables.flatMap(({ sheet, rows, headerRow }) =>
    rows
      .map((cells, i) => ({
        cells,
        line: tables.length > 1 ? `${sheet}, ${i + 1}` : String(i + 1),
      }))
      .slice(headerRow + 1)
      .filter(({ cells }) => cells.some((c) => c !== null && c !== '')),
  );
  const dayFirst = isDayFirst(data.map(({ cells }) => cells[map.date] ?? null));
  const centsOf = (cells: Cell[]) => {
    const cents = parseAmount(cells[map.amount] ?? null);
    if (map.credit === undefined) return cents;
    const credit = parseAmount(cells[map.credit] ?? null);
    return credit ? Math.abs(credit) : cents && -Math.abs(cents);
  };
  const signed = map.credit !== undefined || data.some(({ cells }) => (centsOf(cells) ?? 0) < 0);
  const text = (cells: Cell[], at: number) => String(cells[at] ?? '').trim();

  const good: ImportRow[] = [];
  const bad: { line: string; reason: string }[] = [];
  let balance = 0;
  for (const { cells, line } of data) {
    const occurred_on = parseDate(cells[map.date] ?? null, dayFirst);
    const cents = centsOf(cells);
    if (!occurred_on) {
      bad.push({ line, reason: tr('data inválida', 'invalid date') });
      continue;
    }
    if (!cents || Math.abs(cents) > MAX_CENTS) {
      bad.push({ line, reason: tr('valor inválido', 'invalid amount') });
      continue;
    }
    const type = plain(text(cells, map.kind));
    const income = type ? INCOME.test(type) : signed && cents > 0 === (positive === 'income');
    balance += Math.sign(cents);
    good.push({
      line,
      occurred_on,
      kind: income ? 'income' : 'expense',
      amount_cents: Math.abs(cents),
      description: text(cells, map.description).slice(0, 140) || null,
      categoryName: text(cells, map.category).slice(0, 40) || null,
      external_id: (map.id !== undefined && text(cells, map.id)) || null,
    });
  }
  // Com mais positivos que negativos, pode ser fatura (positivo = gasto) ou extrato.
  const unsureSign = signed && map.kind < 0 && map.credit === undefined && balance > 0;
  return { good, bad, unsureSign };
}

type Comparable = Pick<ImportRow, 'occurred_on' | 'amount_cents' | 'description'> & {
  kind: string;
  external_id?: string | null;
};
const keyOf = (r: Comparable) =>
  [r.occurred_on, r.kind, r.amount_cents, plain(r.description ?? '')].join('|');

/** Posições das linhas que já existem na conta. Dois cafés iguais no arquivo não são repetição. */
export function findDuplicates(rows: Comparable[], existing: Comparable[]): Set<number> {
  const found = new Set<number>();
  // Primeiro pelo código do banco, que não muda quando a pessoa edita a descrição.
  const codes = new Map(rows.flatMap((r, i) => (r.external_id ? [[r.external_id, i]] : [])));
  const left = new Map<string, number>();
  for (const e of existing) {
    const same = e.external_id ? codes.get(e.external_id) : undefined;
    if (same !== undefined) found.add(same);
    else left.set(keyOf(e), (left.get(keyOf(e)) ?? 0) + 1);
  }
  rows.forEach((r, i) => {
    if (found.has(i)) return;
    const n = left.get(keyOf(r)) ?? 0;
    if (n === 0) return;
    left.set(keyOf(r), n - 1);
    found.add(i);
  });
  return found;
}
