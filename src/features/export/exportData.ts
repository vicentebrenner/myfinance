import { loadSupabase } from '../auth/client';

const PAGE = 1000;

type Page<T> = (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>;

/** O PostgREST devolve no máximo 1000 linhas por pedido: busca página por página até vir uma vazia. */
export async function fetchAll<T>(page: Page<T>): Promise<T[]> {
  const rows: T[] = [];
  // Avança pelo que veio (o servidor pode limitar a página abaixo de PAGE) e para na página vazia.
  for (;;) {
    const { data, error } = await page(rows.length, rows.length + PAGE - 1);
    if (error) throw error;
    if (!data || data.length === 0) return rows;
    rows.push(...data);
  }
}

async function fetchCategories() {
  const supabase = await loadSupabase();
  return fetchAll((f, t) => supabase.from('categories').select('*').order('id').range(f, t));
}

async function fetchTransactions() {
  const supabase = await loadSupabase();
  return fetchAll((f, t) =>
    supabase.from('transactions').select('*').order('occurred_on').order('id').range(f, t),
  );
}

/** Todas as tabelas do usuário, com os nomes do banco. O RLS só devolve o que é dele. */
async function fetchEverything() {
  const supabase = await loadSupabase();
  const [
    profiles,
    categories,
    transactions,
    recurring_items,
    recurring_amounts,
    recurring_overrides,
    recurring_payments,
    budgets,
    savings_goals,
    savings_movements,
    month_closings,
    closing_adjustments,
    notification_reads,
  ] = await Promise.all([
    fetchAll((f, t) => supabase.from('profiles').select('*').order('user_id').range(f, t)),
    fetchCategories(),
    fetchTransactions(),
    fetchAll((f, t) => supabase.from('recurring_items').select('*').order('id').range(f, t)),
    fetchAll((f, t) =>
      supabase
        .from('recurring_amounts')
        .select('*')
        .order('item_id')
        .order('effective_month')
        .range(f, t),
    ),
    fetchAll((f, t) =>
      supabase.from('recurring_overrides').select('*').order('item_id').order('month').range(f, t),
    ),
    fetchAll((f, t) =>
      supabase.from('recurring_payments').select('*').order('item_id').order('month').range(f, t),
    ),
    fetchAll((f, t) =>
      supabase.from('budgets').select('*').order('month').order('category_id').range(f, t),
    ),
    fetchAll((f, t) => supabase.from('savings_goals').select('*').order('id').range(f, t)),
    fetchAll((f, t) =>
      supabase.from('savings_movements').select('*').order('occurred_on').order('id').range(f, t),
    ),
    fetchAll((f, t) => supabase.from('month_closings').select('*').order('month').range(f, t)),
    fetchAll((f, t) =>
      supabase
        .from('closing_adjustments')
        .select('*')
        .order('month')
        .order('category_id')
        .range(f, t),
    ),
    fetchAll((f, t) => supabase.from('notification_reads').select('*').order('key').range(f, t)),
  ]);
  return {
    profiles,
    categories,
    transactions,
    recurring_items,
    recurring_amounts,
    recurring_overrides,
    recurring_payments,
    budgets,
    savings_goals,
    savings_movements,
    month_closings,
    closing_adjustments,
    notification_reads,
  };
}

export type Everything = Awaited<ReturnType<typeof fetchEverything>>;

/** Backup completo: as linhas como estão no banco, sem o id da conta. Valores em centavos. */
export async function exportAllJson(): Promise<Blob> {
  const backup = {
    app: 'MyFinance',
    version: 1,
    exported_at: new Date().toISOString(),
    data: await fetchEverything(),
  };
  const json = JSON.stringify(
    backup,
    (key, value: unknown) => (key === 'user_id' ? undefined : value),
    2,
  );
  return new Blob([json], { type: 'application/json' });
}

/** Planilha do Excel com uma aba por assunto, pronta para ler, filtrar e somar. */
export async function exportXlsx(): Promise<Blob> {
  const [all, { toSheets }, { writeXlsx }] = await Promise.all([
    fetchEverything(),
    import('./workbook'),
    import('../../lib/xlsx'),
  ]);
  return new Blob([writeXlsx(toSheets(all))], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
}

/** Baixa o arquivo pelo navegador. */
export function download(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url));
}
