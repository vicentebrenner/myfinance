import type { Database } from '../../types/database';
import { loadSupabase } from '../auth/client';
import { centsToCsv, toCsv } from './csv';
import { tr } from '../../lib/i18n';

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

const KIND = { expense: tr('Gasto', 'Expense'), income: tr('Entrada', 'Income') } as const;
const SCHEDULE = {
  open_ended: tr('Sem fim', 'No end date'),
  fixed_term: tr('Com fim', 'With end date'),
  installment: tr('Parcelado', 'Installments'),
} as const;

type Transaction = Database['public']['Tables']['transactions']['Row'];

async function fetchCategories() {
  const supabase = await loadSupabase();
  return fetchAll((f, t) => supabase.from('categories').select('*').order('id').range(f, t));
}

async function fetchTransactions(from?: string, to?: string) {
  const supabase = await loadSupabase();
  return fetchAll((start, end) => {
    let query = supabase.from('transactions').select('*');
    if (from) query = query.gte('occurred_on', from);
    if (to) query = query.lte('occurred_on', to);
    return query.order('occurred_on').order('id').range(start, end);
  });
}

function transactionsCsv(rows: Transaction[], names: Map<string, string>) {
  return toCsv(
    [
      tr('data', 'date'),
      tr('tipo', 'type'),
      tr('categoria', 'category'),
      tr('descricao', 'description'),
      tr('valor', 'amount'),
    ],
    rows.map((t) => [
      t.occurred_on,
      KIND[t.kind as keyof typeof KIND],
      t.category_id ? (names.get(t.category_id) ?? '') : null,
      t.description,
      centsToCsv(t.amount_cents),
    ]),
  );
}

export async function exportTransactionsCsv(from: string, to: string): Promise<Blob> {
  const [categories, rows] = await Promise.all([fetchCategories(), fetchTransactions(from, to)]);
  const names = new Map(categories.map((c) => [c.id, c.name]));
  return new Blob([transactionsCsv(rows, names)], { type: 'text/csv;charset=utf-8' });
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

export async function exportAllZip(): Promise<Blob> {
  const all = await fetchEverything();
  const names = new Map(all.categories.map((c) => [c.id, c.name]));
  const goal = new Map(all.savings_goals.map((g) => [g.id, g.name]));
  const item = new Map(all.recurring_items.map((i) => [i.id, i.name]));
  const cat = (id: string | null) => (id ? (names.get(id) ?? '') : null);

  const files: Record<string, string> = {
    [tr('lancamentos.csv', 'transactions.csv')]: transactionsCsv(all.transactions, names),
    [tr('fixos-e-receitas.csv', 'fixed-and-income.csv')]: toCsv(
      [
        tr('nome', 'name'),
        tr('tipo', 'type'),
        tr('forma', 'schedule'),
        tr('categoria', 'category'),
        tr('dia', 'due_day'),
        tr('inicio', 'start'),
        tr('fim', 'end'),
        tr('parcelas', 'installments'),
      ],
      all.recurring_items.map((i) => [
        i.name,
        KIND[i.kind as keyof typeof KIND],
        SCHEDULE[i.schedule as keyof typeof SCHEDULE],
        cat(i.category_id),
        i.due_day,
        i.start_month,
        i.end_month,
        i.installments_total,
      ]),
    ),
    [tr('valores-dos-fixos.csv', 'fixed-amounts.csv')]: toCsv(
      [tr('nome', 'name'), tr('a_partir_de', 'from_month'), tr('valor', 'amount')],
      all.recurring_amounts.map((a) => [
        item.get(a.item_id) ?? '',
        a.effective_month,
        centsToCsv(a.amount_cents),
      ]),
    ),
    [tr('ajustes-do-mes.csv', 'month-adjustments.csv')]: toCsv(
      [tr('nome', 'name'), tr('mes', 'month'), tr('valor', 'amount')],
      all.recurring_overrides.map((o) => [
        item.get(o.item_id) ?? '',
        o.month,
        centsToCsv(o.amount_cents),
      ]),
    ),
    [tr('pagamentos.csv', 'payments.csv')]: toCsv(
      [tr('nome', 'name'), tr('mes', 'month'), tr('pago_em', 'paid_on')],
      all.recurring_payments.map((p) => [item.get(p.item_id) ?? '', p.month, p.paid_on]),
    ),
    [tr('categorias.csv', 'categories.csv')]: toCsv(
      [tr('nome', 'name'), tr('arquivada', 'archived')],
      all.categories.map((c) => [c.name, c.archived_at ? tr('sim', 'yes') : tr('não', 'no')]),
    ),
    [tr('orcamentos.csv', 'budgets.csv')]: toCsv(
      [tr('mes', 'month'), tr('categoria', 'category'), tr('teto', 'limit')],
      all.budgets.map((b) => [b.month, cat(b.category_id), centsToCsv(b.amount_cents)]),
    ),
    [tr('caixinhas.csv', 'goals.csv')]: toCsv(
      [
        tr('nome', 'name'),
        tr('alvo', 'target'),
        tr('prazo', 'deadline'),
        tr('encerrada', 'closed'),
      ],
      all.savings_goals.map((g) => [
        g.name,
        centsToCsv(g.target_cents),
        g.deadline_month,
        g.archived_at ? tr('sim', 'yes') : tr('não', 'no'),
      ]),
    ),
    [tr('movimentacoes-das-caixinhas.csv', 'goal-movements.csv')]: toCsv(
      [tr('caixinha', 'goal'), tr('data', 'date'), tr('tipo', 'type'), tr('valor', 'amount')],
      all.savings_movements.map((m) => [
        goal.get(m.goal_id) ?? '',
        m.occurred_on,
        m.kind === 'deposit' ? tr('guardado', 'saved') : tr('resgatado', 'withdrawn'),
        centsToCsv(m.amount_cents),
      ]),
    ),
    [tr('fechamentos.csv', 'closings.csv')]: toCsv(
      [tr('mes', 'month'), tr('situacao', 'status'), tr('fechado_em', 'closed_at')],
      all.month_closings.map((c) => [
        c.month,
        c.status === 'closed' ? tr('fechado', 'closed') : tr('reaberto', 'reopened'),
        c.closed_at,
      ]),
    ),
    [tr('ajustes-do-fechamento.csv', 'closing-adjustments.csv')]: toCsv(
      [
        tr('mes', 'month'),
        tr('categoria', 'category'),
        tr('total_informado', 'reported_total'),
        tr('lancado_no_fechamento', 'recorded_at_closing'),
      ],
      all.closing_adjustments.map((a) => [
        a.month,
        cat(a.category_id),
        centsToCsv(a.informed_total_cents),
        centsToCsv(a.launched_at_closing_cents),
      ]),
    ),
  };

  const { strToU8, zipSync } = await import('fflate');
  const zip = zipSync(Object.fromEntries(Object.entries(files).map(([n, c]) => [n, strToU8(c)])));
  return new Blob([zip], { type: 'application/zip' });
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
