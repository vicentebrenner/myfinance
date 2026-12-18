import { useQuery } from '@tanstack/react-query';
import { useSession } from '../../app/session';
import { loadSupabase } from '../auth/client';

const PAGE = 1000;

export interface Totals {
  income: number;
  expense: number;
  /** Gastos por categoria, do maior para o menor. */
  categories: { id: string; cents: number }[];
}

type Row = { kind: string; amount_cents: number; category_id: string | null };

export function sumTransactions(rows: Row[]): Totals {
  let income = 0;
  let expense = 0;
  const byCategory = new Map<string, number>();
  for (const r of rows) {
    if (r.kind === 'income') {
      income += r.amount_cents;
      continue;
    }
    expense += r.amount_cents;
    if (r.category_id)
      byCategory.set(r.category_id, (byCategory.get(r.category_id) ?? 0) + r.amount_cents);
  }
  const categories = [...byCategory].map(([id, cents]) => ({ id, cents }));
  return { income, expense, categories: categories.sort((a, b) => b.cents - a.cents) };
}

/** Entrou e saiu nos lançamentos do período inteiro, sem os filtros da lista. */
export function useTransactionTotals(from: string, to: string) {
  const userId = useSession().session?.user.id;
  return useQuery({
    queryKey: ['transactions', userId, 'totals', from, to],
    enabled: !!userId,
    queryFn: async (): Promise<Totals> => {
      const supabase = await loadSupabase();
      const rows: Row[] = [];
      // A API devolve no máximo 1000 linhas por vez.
      for (;;) {
        const { data, error } = await supabase
          .from('transactions')
          .select('kind, amount_cents, category_id')
          .gte('occurred_on', from)
          .lte('occurred_on', to)
          .order('id')
          .range(rows.length, rows.length + PAGE - 1);
        if (error) throw error;
        rows.push(...data);
        if (data.length < PAGE) return sumTransactions(rows);
      }
    },
  });
}
