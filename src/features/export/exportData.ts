import { loadSupabase } from '../auth/client';
import { centsToCsv, toCsv } from './csv';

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

const KIND = { expense: 'Gasto', income: 'Entrada' } as const;
const SCHEDULE = {
  open_ended: 'Sem fim',
  fixed_term: 'Com fim',
  installment: 'Parcelado',
} as const;

async function categoryNames() {
  const supabase = await loadSupabase();
  const rows = await fetchAll((from, to) =>
    supabase.from('categories').select('id, name, archived_at').order('id').range(from, to),
  );
  return { rows, name: new Map(rows.map((c) => [c.id, c.name])) };
}

async function transactionsCsv(names: Map<string, string>, from?: string, to?: string) {
  const supabase = await loadSupabase();
  const rows = await fetchAll((start, end) => {
    let query = supabase
      .from('transactions')
      .select('kind, amount_cents, category_id, occurred_on, description');
    if (from) query = query.gte('occurred_on', from);
    if (to) query = query.lte('occurred_on', to);
    return query.order('occurred_on').order('id').range(start, end);
  });
  return toCsv(
    ['data', 'tipo', 'categoria', 'descricao', 'valor'],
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
  const { name } = await categoryNames();
  return new Blob([await transactionsCsv(name, from, to)], { type: 'text/csv;charset=utf-8' });
}

export async function exportAllZip(): Promise<Blob> {
  const supabase = await loadSupabase();
  const categories = await categoryNames();
  const [items, amounts, overrides, payments, budgets, goals, movements, closings, adjustments] =
    await Promise.all([
      fetchAll((f, t) =>
        supabase
          .from('recurring_items')
          .select(
            'id, kind, schedule, name, category_id, due_day, start_month, end_month, installments_total',
          )
          .order('id')
          .range(f, t),
      ),
      fetchAll((f, t) =>
        supabase
          .from('recurring_amounts')
          .select('item_id, effective_month, amount_cents')
          .order('item_id')
          .order('effective_month')
          .range(f, t),
      ),
      fetchAll((f, t) =>
        supabase
          .from('recurring_overrides')
          .select('item_id, month, amount_cents')
          .order('item_id')
          .order('month')
          .range(f, t),
      ),
      fetchAll((f, t) =>
        supabase
          .from('recurring_payments')
          .select('item_id, month, paid_on')
          .order('item_id')
          .order('month')
          .range(f, t),
      ),
      fetchAll((f, t) =>
        supabase
          .from('budgets')
          .select('category_id, month, amount_cents')
          .order('month')
          .order('category_id')
          .range(f, t),
      ),
      fetchAll((f, t) =>
        supabase
          .from('savings_goals')
          .select('id, name, target_cents, deadline_month, archived_at')
          .order('id')
          .range(f, t),
      ),
      fetchAll((f, t) =>
        supabase
          .from('savings_movements')
          .select('id, goal_id, kind, amount_cents, occurred_on')
          .order('occurred_on')
          .order('id')
          .range(f, t),
      ),
      fetchAll((f, t) =>
        supabase
          .from('month_closings')
          .select('month, status, closed_at')
          .order('month')
          .range(f, t),
      ),
      fetchAll((f, t) =>
        supabase
          .from('closing_adjustments')
          .select('month, category_id, informed_total_cents, launched_at_closing_cents')
          .order('month')
          .order('category_id')
          .range(f, t),
      ),
    ]);
  const goal = new Map(goals.map((g) => [g.id, g.name]));
  const item = new Map(items.map((i) => [i.id, i.name]));
  const cat = (id: string | null) => (id ? (categories.name.get(id) ?? '') : null);

  const files: Record<string, string> = {
    'lancamentos.csv': await transactionsCsv(categories.name),
    'fixos-e-receitas.csv': toCsv(
      ['nome', 'tipo', 'forma', 'categoria', 'dia', 'inicio', 'fim', 'parcelas'],
      items.map((i) => [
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
    'valores-dos-fixos.csv': toCsv(
      ['nome', 'a_partir_de', 'valor'],
      amounts.map((a) => [
        item.get(a.item_id) ?? '',
        a.effective_month,
        centsToCsv(a.amount_cents),
      ]),
    ),
    'ajustes-do-mes.csv': toCsv(
      ['nome', 'mes', 'valor'],
      overrides.map((o) => [item.get(o.item_id) ?? '', o.month, centsToCsv(o.amount_cents)]),
    ),
    'pagamentos.csv': toCsv(
      ['nome', 'mes', 'pago_em'],
      payments.map((p) => [item.get(p.item_id) ?? '', p.month, p.paid_on]),
    ),
    'categorias.csv': toCsv(
      ['nome', 'arquivada'],
      categories.rows.map((c) => [c.name, c.archived_at ? 'sim' : 'não']),
    ),
    'orcamentos.csv': toCsv(
      ['mes', 'categoria', 'teto'],
      budgets.map((b) => [b.month, cat(b.category_id), centsToCsv(b.amount_cents)]),
    ),
    'caixinhas.csv': toCsv(
      ['nome', 'alvo', 'prazo', 'encerrada'],
      goals.map((g) => [
        g.name,
        centsToCsv(g.target_cents),
        g.deadline_month,
        g.archived_at ? 'sim' : 'não',
      ]),
    ),
    'movimentacoes-das-caixinhas.csv': toCsv(
      ['caixinha', 'data', 'tipo', 'valor'],
      movements.map((m) => [
        goal.get(m.goal_id) ?? '',
        m.occurred_on,
        m.kind === 'deposit' ? 'guardado' : 'resgatado',
        centsToCsv(m.amount_cents),
      ]),
    ),
    'fechamentos.csv': toCsv(
      ['mes', 'situacao', 'fechado_em'],
      closings.map((c) => [c.month, c.status === 'closed' ? 'fechado' : 'reaberto', c.closed_at]),
    ),
    'ajustes-do-fechamento.csv': toCsv(
      ['mes', 'categoria', 'total_informado', 'lancado_no_fechamento'],
      adjustments.map((a) => [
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
