import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSession } from '../../app/session';
import { decodeText, parseCsv } from '../../lib/csv';
import { loadSupabase } from '../auth/client';
import { fetchAll } from '../export/exportData';
import type { Json } from '../../types/database';
import type { Restored } from './backup';
import type { FixedRow, Sheet } from './detect';
import { plain, type ImportRow } from './mapping';

const BATCH = 500;

/** Lê o arquivo no próprio navegador: nada sai do aparelho antes de confirmar. */
export async function readFile(file: File): Promise<Sheet[]> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  // Todo .xlsx é um zip e começa com "PK".
  if (bytes[0] === 0x50 && bytes[1] === 0x4b)
    return (await import('../../lib/xlsx')).readXlsx(bytes);
  return [{ name: null, rows: parseCsv(decodeText(bytes)) }];
}

/** O que já existe na conta no período do arquivo, para marcar os repetidos. */
export async function fetchExisting(rows: ImportRow[]) {
  const dates = rows.map((r) => r.occurred_on).sort();
  const supabase = await loadSupabase();
  return fetchAll((from, to) =>
    supabase
      .from('transactions')
      .select('occurred_on, kind, amount_cents, description')
      .gte('occurred_on', dates[0]!)
      .lte('occurred_on', dates.at(-1)!)
      .order('id')
      .range(from, to),
  );
}

/** Fixos e receitas sem fim que a conta já tem. */
export async function fetchFixed() {
  const supabase = await loadSupabase();
  const { data, error } = await supabase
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
  const supabase = await loadSupabase();
  const { error } = await supabase.from('transactions').delete().eq('import_id', importId);
  if (error) throw error;
}

async function fetchNames() {
  const supabase = await loadSupabase();
  const { data, error } = await supabase.from('categories').select('id, name, sort_order');
  if (error) throw error;
  return data;
}

/** Cria as categorias que faltam e devolve o id de cada nome. */
async function ensureCategories(rows: Categorized[]) {
  let categories = await fetchNames();
  const missing = missingCategories(rows, categories);
  if (missing.length > 0) {
    const supabase = await loadSupabase();
    const last = Math.max(0, ...categories.map((c) => c.sort_order));
    const { error } = await supabase
      .from('categories')
      // Cor e ícone são preenchidos no banco, pelo nome.
      .insert(missing.map((name, i) => ({ name, sort_order: last + i + 1 })) as never);
    if (error) throw error;
    categories = await fetchNames();
  }
  return new Map(categories.map((c) => [plain(c.name), c.id]));
}

/** Cria as categorias que faltam e grava tudo com o mesmo `import_id`. Se um lote falhar, nenhum fica. */
export function useImport() {
  return useImportMutation(
    async ({ rows, fallbackId }: { rows: ImportRow[]; fallbackId: string }) => {
      const supabase = await loadSupabase();
      const byName = await ensureCategories(rows);

      const importId = crypto.randomUUID();
      const lines = rows.map(({ kind, amount_cents, occurred_on, description, categoryName }) => ({
        id: crypto.randomUUID(),
        import_id: importId,
        kind,
        amount_cents,
        occurred_on,
        description,
        category_id:
          kind === 'income' ? null : (byName.get(plain(categoryName ?? '')) ?? fallbackId),
      }));
      for (let i = 0; i < lines.length; i += BATCH) {
        const { error } = await supabase.from('transactions').insert(lines.slice(i, i + BATCH));
        if (!error) continue;
        if (i > 0) await undo(importId);
        throw error;
      }
      return { importId, count: lines.length };
    },
  );
}

async function undoFixed(ids: string[]) {
  const supabase = await loadSupabase();
  const { error } = await supabase.from('recurring_items').delete().in('id', ids);
  if (error) throw error;
}

/** Cadastra os gastos fixos e as receitas da planilha. Se um falhar, nenhum fica. */
export function useImportFixed() {
  return useImportMutation(
    async ({
      rows,
      fallbackId,
      month,
    }: {
      rows: FixedRow[];
      fallbackId: string;
      month: string;
    }) => {
      const supabase = await loadSupabase();
      const byName = await ensureCategories(rows);
      const ids: string[] = [];
      for (const r of rows) {
        const id = crypto.randomUUID();
        const { error } = await supabase.rpc('create_recurring_item', {
          p_id: id,
          p_kind: r.kind,
          p_schedule: 'open_ended',
          p_name: r.name,
          p_start_month: month,
          p_amount_cents: r.amount_cents,
          ...(r.due_day && { p_due_day: r.due_day }),
          ...(r.kind === 'expense' && {
            p_category_id: byName.get(plain(r.categoryName ?? '')) ?? fallbackId,
          }),
        });
        if (error) {
          if (ids.length > 0) await undoFixed(ids);
          throw error;
        }
        ids.push(id);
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
    const supabase = await loadSupabase();
    const { data: restored, error } = await supabase.rpc('restore_backup', { p_data: data });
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
      const supabase = await loadSupabase();
      const last = await supabase
        .from('transactions')
        .select('import_id, created_at')
        .not('import_id', 'is', null)
        .order('created_at', { ascending: false })
        .limit(1);
      if (last.error) throw last.error;
      const row = last.data[0];
      if (!row?.import_id) return null;
      const { count, error } = await supabase
        .from('transactions')
        .select('id', { count: 'exact', head: true })
        .eq('import_id', row.import_id);
      if (error) throw error;
      return { importId: row.import_id, at: row.created_at, count: count ?? 0 };
    },
  });
}
