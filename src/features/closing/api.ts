import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSession } from '../../app/session';
import { addMonths, monthOf, todaySP } from '../../lib/dates';
import type { Database } from '../../types/database';
import { loadSupabase } from '../auth/client';

type Tables = Database['public']['Tables'];
type Functions = Database['public']['Functions'];
export type Closing = Tables['month_closings']['Row'] & {
  closing_adjustments: Pick<Tables['closing_adjustments']['Row'], 'category_id'>[];
};
// Os tipos gerados não marcam colunas nulas de função.
export type Spending = Omit<Functions['month_spending']['Returns'][number], 'informed_cents'> & {
  informed_cents: number | null;
};
export type HistoryMonth = Omit<Functions['month_history']['Returns'][number], 'closing_status'> & {
  closing_status: 'closed' | 'reopened' | null;
};
export type Adjustment = { category_id: string; informed_total_cents: number };

/** Fechamentos com as categorias ajustadas (tabela pequena: um por mês). */
export function useClosings() {
  const userId = useSession().session?.user.id;
  return useQuery({
    queryKey: ['closings', userId],
    enabled: !!userId,
    queryFn: async (): Promise<Closing[]> => {
      const supabase = await loadSupabase();
      const { data, error } = await supabase
        .from('month_closings')
        .select('*, closing_adjustments(category_id)');
      if (error) throw error;
      return data as Closing[];
    },
  });
}

/** Por categoria: lançado, informado no fechamento e considerado. */
export function useMonthSpending(month: string) {
  const userId = useSession().session?.user.id;
  return useQuery({
    queryKey: ['spending', userId, month],
    enabled: !!userId,
    queryFn: async (): Promise<Spending[]> => {
      const supabase = await loadSupabase();
      const { data, error } = await supabase.rpc('month_spending', { p_month: month });
      if (error) throw error;
      return data;
    },
  });
}

/** Do primeiro mês com dados até `to`, com saldo acumulado. */
export function useHistory(to: string) {
  const userId = useSession().session?.user.id;
  return useQuery({
    queryKey: ['history', userId, to],
    enabled: !!userId,
    queryFn: async (): Promise<HistoryMonth[]> => {
      const supabase = await loadSupabase();
      const { data, error } = await supabase.rpc('month_history', { p_to: to });
      if (error) throw error;
      return data as HistoryMonth[];
    },
  });
}

function useClosingMutation<T>(run: (input: T) => Promise<void>) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: run,
    onSuccess: () =>
      Promise.all(
        ['closings', 'spending', 'history', 'summary', 'budget'].map((key) =>
          client.invalidateQueries({ queryKey: [key] }),
        ),
      ),
  });
}

export function useCloseMonth() {
  return useClosingMutation(
    async ({ month, adjustments }: { month: string; adjustments: Adjustment[] }) => {
      const supabase = await loadSupabase();
      const { error } = await supabase.rpc('close_month', {
        p_month: month,
        p_adjustments: adjustments,
      });
      if (error) throw error;
    },
  );
}

export function useReopenMonth() {
  return useClosingMutation(async (month: string) => {
    const supabase = await loadSupabase();
    const { error } = await supabase.rpc('reopen_month', { p_month: month });
    if (error) throw error;
  });
}

/** Já existe algum mês anterior com dados? `undefined` enquanto não sabe. */
export function useHasHistory(): boolean | undefined {
  const history = useHistory(addMonths(monthOf(todaySP()), -1));
  return history.data && history.data.length > 0;
}
