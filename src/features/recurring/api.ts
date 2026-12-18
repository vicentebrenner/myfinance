import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSession } from '../../app/session';
import type { Database } from '../../types/database';
import { loadSupabase } from '../auth/client';
import type { RecurringCreateArgs } from './schema';

export type RecurringStatusRow =
  Database['public']['Functions']['recurring_status']['Returns'][number];
export type CommitmentRow =
  Database['public']['Functions']['recurring_commitments']['Returns'][number];

/** Itens que valem no mês, com valor, vencimento e estado (pago, pendente, atrasado). */
export function useRecurringStatus(month: string) {
  const userId = useSession().session?.user.id;
  return useQuery({
    queryKey: ['recurring', userId, month],
    enabled: !!userId,
    queryFn: async (): Promise<RecurringStatusRow[]> => {
      const supabase = await loadSupabase();
      const { data, error } = await supabase.rpc('recurring_status', { p_month: month });
      if (error) throw error;
      return data;
    },
  });
}

/** Total comprometido de `month` até `to` (sem ele, 12 meses), por item. */
export function useCommitments(month: string, to?: string) {
  const userId = useSession().session?.user.id;
  return useQuery({
    queryKey: ['commitments', userId, month, to],
    enabled: !!userId,
    queryFn: async (): Promise<CommitmentRow[]> => {
      const supabase = await loadSupabase();
      const { data, error } = await supabase.rpc('recurring_commitments', {
        p_month: month,
        ...(to && { p_to: to }),
      });
      if (error) throw error;
      return data;
    },
  });
}

function useRecurringMutation<T, R = void>(run: (input: T) => Promise<R>) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: run,
    onSuccess: () =>
      Promise.all([
        client.invalidateQueries({ queryKey: ['recurring'] }),
        client.invalidateQueries({ queryKey: ['commitments'] }),
        client.invalidateQueries({ queryKey: ['summary'] }),
        client.invalidateQueries({ queryKey: ['history'] }),
      ]),
  });
}

function check({ error }: { error: unknown }) {
  if (error) throw error;
}

/** Cria o item; o id nasce no formulário, e repetir o mesmo id não duplica. */
export function useCreateRecurring() {
  return useRecurringMutation(async (args: RecurringCreateArgs & { p_id: string }) => {
    const supabase = await loadSupabase();
    check(await supabase.rpc('create_recurring_item', args));
  });
}

export type AmountScope = 'this_month' | 'from_now';

/**
 * Nome, categoria e dia valem para todos os meses; o valor (opcional) vale a partir de `p_month`.
 * Tudo numa transação só no banco. Item apagado em outro lugar volta P0002.
 */
export function useUpdateRecurring() {
  return useRecurringMutation(
    async (args: {
      p_item: string;
      p_name: string;
      p_category_id: string | null;
      p_due_day: number | null;
      p_month?: string;
      p_amount_cents?: number;
      p_scope?: AmountScope;
    }) => {
      const supabase = await loadSupabase();
      // Os tipos gerados não marcam categoria e dia como nulos (o banco aceita null).
      check(await supabase.rpc('update_recurring_item', args as never));
    },
  );
}

/** "Só este mês" (ajuste) ou "daqui pra frente" (nova versão a partir de `p_month`). */
export function useSetRecurringAmount() {
  return useRecurringMutation(
    async (args: {
      p_item: string;
      p_month: string;
      p_amount_cents: number;
      p_scope: AmountScope;
    }) => {
      const supabase = await loadSupabase();
      check(await supabase.rpc('set_recurring_amount', args));
    },
  );
}

export function useEndRecurring() {
  return useRecurringMutation(async (args: { p_item: string; p_last_month: string }) => {
    const supabase = await loadSupabase();
    check(await supabase.rpc('end_recurring_item', args));
  });
}

/** Apaga de todos os meses, com versões, ajustes e pagamentos. */
export function useDeleteRecurring() {
  return useRecurringMutation(async (id: string) => {
    const supabase = await loadSupabase();
    check(await supabase.from('recurring_items').delete().eq('id', id));
  });
}

export function useMarkPaid() {
  return useRecurringMutation(
    async (args: {
      p_item: string;
      p_month: string;
      p_paid_on: string;
      p_amount_cents?: number;
    }) => {
      const supabase = await loadSupabase();
      check(await supabase.rpc('mark_paid', args));
    },
  );
}

/** Desmarca o pagamento do mês. */
export function useUnmarkPaid() {
  return useRecurringMutation(async ({ item, month }: { item: string; month: string }) => {
    const supabase = await loadSupabase();
    check(
      await supabase.from('recurring_payments').delete().eq('item_id', item).eq('month', month),
    );
  });
}
