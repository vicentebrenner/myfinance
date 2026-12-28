import type { Cell } from '../../lib/xlsx';
import {
  buildRows,
  HEADERS,
  INCOME,
  parseAmount,
  parseDate,
  plain,
  type Mapping,
  type Table,
} from './mapping';

export interface Sheet {
  name: string | null;
  rows: Cell[][];
  cardBill?: boolean;
}

export interface FixedRow {
  line: string;
  name: string;
  kind: 'expense' | 'income';
  amount_cents: number;
  due_day: number | null;
  categoryName: string | null;
}

export interface Transactions {
  type: 'transactions';
  tables: Table[];
  mapping: Mapping;
  /** Colunas que servem para o campo; mais de uma = perguntar. */
  options: { date: number[]; amount: number[] };
  /** O arquivo diz que é fatura de cartão (OFX). */
  cardBill?: boolean;
}

export interface Fixed {
  type: 'fixed';
  items: FixedRow[];
  /** Ano escrito no título da planilha. */
  year: number | null;
}

const SAMPLE = 200;
const DEBIT = /^(debito|saida|debit|despesa|withdraw)/;
const CREDIT = /^(credito|entrada|credit|receita|deposit)/;
// Números que não são o valor do lançamento.
const NOT_AMOUNT = /^(saldo|balance|parcela|doc|id|cod|num|n[ºo°]|agencia|conta|cpf|cnpj)/;
const FIXED_NAME = /^(descri|nome|name|conta|fonte|source|despesa|gasto|item|servico)/;
const FIXED_DUE = /^(dia|venc|due|day)/;
const FIXED_END = /^(fim|termino|end|parcela|installment)/;
const FIXED_HINT =
  /\b(fix[ao]s?|fixed|mensa(l|is)|monthly|recorrentes?|recurring|receitas?|rendas?)\b/;

const filled = (c: Cell | undefined): c is Exclude<Cell, null> =>
  c !== null && c !== undefined && c !== '';
const isDate = (c: Cell) => !!(parseDate(c, true) ?? parseDate(c, false));
const MONEY = /^[-+−(\s]*(R\$|US\$|[$€£])?[-−\s]*\d[\d.,]*\s*\)?$/i;
const isMoney = (c: Cell) =>
  typeof c === 'number' || (typeof c === 'string' && MONEY.test(c) && !isDate(c));
/** Tem cifrão ou centavos: é dinheiro, não um código ou um dia. */
const looksPaid = (c: Cell) =>
  typeof c === 'number' ? !Number.isInteger(c) : /[$€£]|[.,]\d{1,2}\)?\s*$/.test(String(c));

const namesOf = (row: Cell[] | undefined) => (row ?? []).map((c) => plain(String(c ?? '')));

/** Onde os dados começam: depois do cabeçalho conhecido ou, sem ele, na primeira linha com data e valor. */
function findHeader(rows: Cell[][]): number | null {
  for (let i = 0; i < Math.min(rows.length, 15); i++) {
    const names = namesOf(rows[i]);
    const has = (test: RegExp) => names.some((n) => test.test(n));
    if (has(HEADERS.date) && (has(HEADERS.amount) || (has(DEBIT) && has(CREDIT)))) return i;
  }
  const first = rows.findIndex(
    (r) => r.some((c) => isDate(c)) && r.some((c) => filled(c) && isMoney(c)),
  );
  return first < 0 ? null : first - 1;
}

function findTransactions({ name, rows, cardBill }: Sheet): Transactions | null {
  const headerRow = findHeader(rows);
  if (headerRow === null) return null;
  const header = namesOf(rows[headerRow]);
  const data = rows.slice(headerRow + 1, headerRow + 1 + SAMPLE);
  const columns = Array.from({ length: Math.max(0, ...data.map((r) => r.length)) }, (_, i) =>
    data.map((r) => r[i]).filter(filled),
  );
  const share = (i: number, test: (c: Cell) => boolean) =>
    columns[i]?.length ? columns[i].filter(test).length / columns[i].length : 0;
  const indexes = columns.map((_, i) => i);
  const named = (test: RegExp) => header.findIndex((n) => test.test(n));
  const pick = (at: number, test: (c: Cell) => boolean, others: () => number[]) =>
    at >= 0 && share(at, test) >= 0.5 ? [at] : others();

  const dates = pick(named(HEADERS.date), isDate, () =>
    indexes.filter((i) => share(i, isDate) >= 0.7),
  );
  const date = dates[0];
  if (date === undefined) return null;

  const debit = named(DEBIT);
  const credit = named(CREDIT);
  const split =
    named(HEADERS.amount) < 0 &&
    debit >= 0 &&
    credit >= 0 &&
    [debit, credit].every((i) => share(i, isMoney) >= 0.5 || !columns[i]?.length);
  const amounts = split
    ? [debit]
    : pick(named(HEADERS.amount), isMoney, () => {
        const numeric = indexes.filter(
          (i) =>
            !dates.includes(i) && !NOT_AMOUNT.test(header[i] ?? '') && share(i, isMoney) >= 0.7,
        );
        const paid = numeric.filter((i) => share(i, looksPaid) >= 0.3);
        return paid.length > 0 ? paid : numeric;
      });
  const amount = amounts[0];
  if (amount === undefined) return null;

  const used = new Set([...dates, ...amounts, ...(split ? [credit] : [])]);
  const free = (at: number) => (used.has(at) ? -1 : at);
  const category = free(named(HEADERS.category));
  const kind = free(named(HEADERS.kind));
  const isText = (c: Cell) => typeof c === 'string' && !isMoney(c) && !isDate(c);
  const length = (i: number) => columns[i]!.reduce<number>((sum, c) => sum + String(c).length, 0);
  const longest = indexes
    .filter((i) => !used.has(i) && i !== category && i !== kind && share(i, isText) >= 0.5)
    .sort((a, b) => length(b) - length(a))[0];
  const description = free(named(HEADERS.description));
  const id = named(/^fitid$/);

  const mapping: Mapping = {
    date,
    amount,
    description: description >= 0 ? description : (longest ?? -1),
    category,
    kind,
    ...(split && { credit }),
    ...(id >= 0 && { id }),
  };
  const tables = [{ sheet: name, rows, headerRow }];
  if (buildRows(tables, mapping).good.length === 0) return null;
  const options = { date: dates, amount: amounts };
  return { type: 'transactions', tables, mapping, options, cardBill };
}

/** Lista de contas do mês, sem data: nome, valor mensal e, se tiver, dia e categoria. */
function findFixed({ name, rows }: Sheet): FixedRow[] {
  const headerRow = rows.slice(0, 15).findIndex((r) => {
    const names = namesOf(r);
    return names.some((n) => FIXED_NAME.test(n)) && names.some((n) => HEADERS.amount.test(n));
  });
  if (headerRow < 0) return [];
  const header = namesOf(rows[headerRow]);
  const at = (test: RegExp) => header.findIndex((n) => test.test(n));
  const [nameAt, amountAt, dueAt] = [at(FIXED_NAME), at(HEADERS.amount), at(FIXED_DUE)];
  const [categoryAt, kindAt, endAt] = [at(HEADERS.category), at(HEADERS.kind), at(FIXED_END)];
  const title = [name ?? '', ...rows.slice(0, headerRow).flat().map(String)].map(plain);
  const hints = [...title, header[nameAt]!, header[amountAt]!];
  if (dueAt < 0 && !hints.some((h) => FIXED_HINT.test(h))) return [];
  const incomes = [plain(name ?? ''), header[nameAt]!].some((h) =>
    /receita|renda|income|salari/.test(h),
  );

  return rows.slice(headerRow + 1).flatMap((cells, i) => {
    const text = (column: number) => String(cells[column] ?? '').trim();
    const cents = parseAmount(cells[amountAt] ?? null);
    const item = text(nameAt);
    // O que tem fim ou parcelas precisa de mais dados do que a lista traz.
    if (!item || !cents || cents < 0 || /^(sub)?total/i.test(item) || text(endAt)) return [];
    const day = Number(text(dueAt));
    const type = plain(text(kindAt));
    return [
      {
        line: `${name ?? ''}${headerRow + 2 + i}`,
        name: item.slice(0, 60),
        kind: (type ? INCOME.test(type) : incomes) ? ('income' as const) : ('expense' as const),
        amount_cents: cents,
        due_day: Number.isInteger(day) && day >= 1 && day <= 31 ? day : null,
        categoryName: text(categoryAt).slice(0, 40) || null,
      },
    ];
  });
}

/** Descobre sozinho o que a planilha traz, olhando o conteúdo das colunas em todas as abas. */
export function detect(sheets: Sheet[]): Transactions | Fixed | null {
  for (const sheet of sheets) {
    const found = findTransactions(sheet);
    if (!found) continue;
    // Uma aba por mês: entram todas as que têm o mesmo cabeçalho.
    const headerOf = ({ rows, headerRow }: Table) => namesOf(rows[headerRow]).join('|');
    const header = headerOf(found.tables[0]!);
    const same = sheets
      .slice(sheets.indexOf(sheet) + 1)
      .flatMap((s) => findTransactions(s)?.tables ?? [])
      .filter((t) => header && headerOf(t) === header);
    return { ...found, tables: [...found.tables, ...same] };
  }
  const items = sheets.flatMap(findFixed);
  if (items.length === 0) return null;
  const titles = sheets.flatMap((s) => [s.name ?? '', ...s.rows.slice(0, 3).flat().map(String)]);
  const year = titles.map((t) => /\b20\d{2}\b/.exec(t)?.[0]).find(Boolean);
  return { type: 'fixed', items, year: year ? Number(year) : null };
}
