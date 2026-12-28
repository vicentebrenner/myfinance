import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSession } from '../../app/session';
import { addDays, earliestDate } from '../../lib/dates';
import { decodeText, parseCsv } from '../../lib/csv';
import { loadDb } from '../auth/client';
import { fetchAll } from '../export/exportData';
import type { Json } from '../../types/database';
import type { Known } from './guess';
import type { Restored } from './backup';
import type { FixedRow, Sheet } from './detect';
import { plain, type ImportRow } from './mapping';
import { isOfx, parseOfx } from './ofx';

const BATCH = 500;

/** Lê o arquivo no próprio navegador: nada sai do aparelho antes de confirmar. */
export async function readFile(file: File): Promise<Sheet[]> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  // Todo .xlsx é um zip e começa com "PK".
  if (bytes[0] === 0x50 && bytes[1] === 0x4b)
    return (await import('../../lib/xlsx')).readXlsx(bytes);
  const text = decodeText(bytes);
  if (isOfx(text)) return [parseOfx(text)];
  return [{ name: null, rows: parseCsv(text) }];
}

/** O que já existe na conta no período do arquivo, para marcar os repetidos. */
export async function fetchExisting(rows: ImportRow[]) {
  const dates = rows.map((r) => r.occurred_on).sort();
  const db = await loadDb();
  return fetchAll((from, to) =>
    db
      .from('transactions')
      .select('occurred_on, kind, amount_cents, description, external_id, card_id, purchase_id')
      // Folga de 3 dias: a parcela lançada à mão pode ter outra data na fatura.
      .gte('occurred_on', addDays(dates[0]!, -3))
      .lte('occurred_on', addDays(dates.at(-1)!, 3))
      .order('id')
      .range(from, to),
  );
}

/** Como a pessoa já classificou cada nome, nos lançamentos do último ano e nos fixos. */
export async function fetchKnown(): Promise<Known[]> {
  const db = await loadDb();
  const [transactions, items] = await Promise.all([
    fetchAll((from, to) =>
      db
        .from('transactions')
        .select('text:description, category_id')
        .eq('kind', 'expense')
        .not('description', 'is', null)
        .gte('occurred_on', earliestDate())
        .order('id')
        .range(from, to),
    ),
    fetchAll((from, to) =>
      db
        .from('recurring_items')
        .select('text:name, category_id')
        .eq('kind', 'expense')
        .order('id')
        .range(from, to),
    ),
  ]);
  return [...transactions, ...items];
}

/** Fixos e receitas sem fim que a conta já tem. */
export async function fetchFixed() {
  const db = await loadDb();
  const { data, error } = await db
    .from('recurring_items')
    .select('name, kind')
    .is('end_month', null);
  if (error) throw error;
  return data;
}

type Categorized = Pick<ImportRow, 'kind' | 'categoryName'>;

/** Categorias de gasto do arquivo que a conta ainda não tem. */
export function missingCategories(rows: Categorized[], existing: { name: string }[]): string[] {
  const known = new Set(existing.map((c) => plain(c.name)));
  const missing = new Map<string, string>();
  for (const { kind, categoryName: name } of rows)
    if (kind === 'expense' && name && !known.has(plain(name)) && !missing.has(plain(name)))
      missing.set(plain(name), name);
  return [...missing.values()];
}

function useImportMutation<T, R>(run: (input: T) => Promise<R>) {
  const client = useQueryClient();
  // Muda lançamentos, categorias e tudo que se calcula a partir deles.
  return useMutation({ mutationFn: run, onSuccess: () => client.invalidateQueries() });
}

async function undo(importId: string) {
  const db = await loadDb();
  const { error } = await db.from('transactions').delete().eq('import_id', importId);
  if (error) throw error;
}

async function fetchNames() {
  const db = await loadDb();
  const { data, error } = await db
    .from('categories')
    .select('id, name, sort_order')
    // As arquivadas primeiro: com duas de mesmo nome, vale a ativa, que fica por último.
    .order('archived_at', { nullsFirst: false });
  if (error) throw error;
  return data;
}

/** Cria as categorias que faltam e devolve o id de cada nome. */
async function ensureCategories(rows: Categorized[]) {
  let categories = await fetchNames();
  const missing = missingCategories(rows, categories);
  if (missing.length > 0) {
    const db = await loadDb();
    const last = Math.max(0, ...categories.map((c) => c.sort_order));
    const { error } = await db
      .from('categories')
      // Cor e ícone são preenchidos no banco, pelo nome.
      .insert(missing.map((name, i) => ({ name, sort_order: last + i + 1 })) as never);
    if (error) throw error;
    categories = await fetchNames();
  }
  return new Map(categories.map((c) => [plain(c.name), c.id]));
}

/** `categoryId`: escolhida pelo app ou pela pessoa, quando o arquivo não traz a categoria. */
type WithCategory<T> = T & { categoryId: string | undefined };

function categoryOf(
  r: { categoryName: string | null; categoryId: string | undefined },
  byName: Map<string, string>,
) {
  const id = r.categoryId || byName.get(plain(r.categoryName ?? ''));
  if (!id) throw new Error('missing_category');
  return id;
}

/** Cria as categorias que faltam e grava tudo com o mesmo `import_id`. Se um lote falhar, nenhum fica. */
export function useImport() {
  return useImportMutation(
    async ({
      rows,
      cardId,
      importId,
      retry,
    }: {
      rows: WithCategory<ImportRow>[];
      cardId: string | null;
      importId: string;
      retry: boolean;
    }) => {
      const db = await loadDb();
      // A tentativa anterior pode ter gravado sem a resposta chegar: limpa para não entrar em dobro.
      if (retry) await undo(importId);
      const byName = await ensureCategories(rows);

      const lines = rows.map((r) => ({
        id: crypto.randomUUID(),
        import_id: importId,
        kind: r.kind,
        amount_cents: r.amount_cents,
        occurred_on: r.occurred_on,
        description: r.description,
        external_id: r.external_id,
        card_id: cardId,
        category_id: r.kind === 'income' ? null : categoryOf(r, byName),
      }));
      for (let i = 0; i < lines.length; i += BATCH) {
        const { error } = await db.from('transactions').insert(lines.slice(i, i + BATCH));
        if (!error) continue;
        if (i > 0) await undo(importId);
        throw error;
      }
      return { importId, count: lines.length };
    },
  );
}

async function undoFixed(ids: string[]) {
  const db = await loadDb();
  const { error } = await db.from('recurring_items').delete().in('id', ids);
  if (error) throw error;
}

/** Cadastra os gastos fixos e as receitas da planilha. Se um falhar, nenhum fica. */
export function useImportFixed() {
  return useImportMutation(
    async ({
      rows,
      month,
    }: {
      /** O mesmo id em cada tentativa: o banco ignora o repetido. */
      rows: (WithCategory<FixedRow> & { id: string })[];
      month: string;
    }) => {
      const db = await loadDb();
      const byName = await ensureCategories(rows);
      const ids: string[] = [];
      for (const r of rows) {
        ids.push(r.id);
        const { error } = await db.rpc('create_recurring_item', {
          p_id: r.id,
          p_kind: r.kind,
          p_schedule: 'open_ended',
          p_name: r.name,
          p_start_month: month,
          p_amount_cents: r.amount_cents,
          ...(r.due_day && { p_due_day: r.due_day }),
          ...(r.kind === 'expense' && {
            p_category_id: categoryOf(r, byName),
          }),
        });
        if (error) {
          await undoFixed(ids);
          throw error;
        }
      }
      return ids;
    },
  );
}

export function useUndoFixed() {
  return useImportMutation(undoFixed);
}

/** Traz do backup o que falta na conta. O banco faz tudo de uma vez: se algo falhar, nada entra. */
export function useRestoreBackup() {
  return useImportMutation(async (data: Json) => {
    const db = await loadDb();
    const { data: restored, error } = await db.rpc('restore_backup', { p_data: data });
    // Classes 22 e 23 do Postgres: dado inválido ou que quebra uma regra da tabela.
    if (error && /^2[23]/.test(error.code)) throw new Error('invalid_backup');
    if (error) throw error;
    return restored as unknown as Restored;
  });
}

export function useUndoImport() {
  return useImportMutation(undo);
}

/** A importação mais recente que ainda existe, para poder desfazer depois. */
export function useLastImport() {
  const userId = useSession().session?.user.id;
  return useQuery({
    queryKey: ['transactions', userId, 'last-import'],
    enabled: !!userId,
    queryFn: async () => {
      const db = await loadDb();
      const last = await db
        .from('transactions')
        .select('import_id, created_at')
        .not('import_id', 'is', null)
        .order('created_at', { ascending: false })
        .limit(1);
      if (last.error) throw last.error;
      const row = last.data[0];
      if (!row?.import_id) return null;
      const { count, error } = await db
        .from('transactions')
        .select('id', { count: 'exact', head: true })
        .eq('import_id', row.import_id);
      if (error) throw error;
      return { importId: row.import_id, at: row.created_at, count: count ?? 0 };
    },
  });
}
