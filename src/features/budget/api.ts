import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSession } from '../../app/session';
import type { Database } from '../../types/database';
import { loadSupabase } from '../auth/client';

type Functions = Database['public']['Functions'];
// Os tipos gerados não marcam colunas nulas de função: sem teto, budget_cents vem nulo.
export type BudgetRow = Omit<Functions['budget_status']['Returns'][number], 'budget_cents'> & {
  budget_cents: number | null;
};
export type MonthSummary = Functions['month_summary']['Returns'][number];

/** Por categoria: teto, gasto variável do mês e estado (calculados no banco). */
export function useBudgetStatus(month: string) {
  const userId = useSession().session?.user.id;
  return useQuery({
    queryKey: ['budget', userId, month],
    enabled: !!userId,
    queryFn: async (): Promise<BudgetRow[]> => {
      const supabase = await loadSupabase();
      const { data, error } = await supabase.rpc('budget_status', { p_month: month });
      if (error) throw error;
      return data;
    },
  });
}

/** Entra, sai, sobra realizada e prevista do mês (calculados no banco). */
export function useMonthSummary(month: string) {
  const userId = useSession().session?.user.id;
  return useQuery({
    queryKey: ['summary', userId, month],
    enabled: !!userId,
    queryFn: async (): Promise<MonthSummary> => {
      const supabase = await loadSupabase();
      const { data, error } = await supabase.rpc('month_summary', { p_month: month });
      if (error) throw error;
      return data[0]!;
    },
  });
}

function useBudgetMutation<T, R>(run: (input: T) => Promise<R>) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: run,
    onSuccess: () =>
      Promise.all([
        client.invalidateQueries({ queryKey: ['budget'] }),
        client.invalidateQueries({ queryKey: ['summary'] }),
        client.invalidateQueries({ queryKey: ['history'] }),
      ]),
  });
}

export function useSetBudget() {
  return useBudgetMutation(
    async (args: { p_category_id: string; p_month: string; p_amount_cents: number }) => {
      const supabase = await loadSupabase();
      const { error } = await supabase.rpc('set_budget', args);
      if (error) throw error;
    },
  );
}

export function useDeleteBudget() {
  return useBudgetMutation(async ({ categoryId, month }: { categoryId: string; month: string }) => {
    const supabase = await loadSupabase();
    const { error } = await supabase
      .from('budgets')
      .delete()
      .eq('category_id', categoryId)
      .eq('month', month);
    if (error) throw error;
  });
}

/** Copia os tetos do mês anterior que ainda não existem; devolve quantos criou. */
export function useCopyBudget() {
  return useBudgetMutation(async (args: { p_from: string; p_to: string }) => {
    const supabase = await loadSupabase();
    const { data, error } = await supabase.rpc('copy_budget', args);
    if (error) throw error;
    return data;
  });
}
