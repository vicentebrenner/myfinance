import { useMutation, useQueryClient } from '@tanstack/react-query';
import { loadSupabase } from '../auth/client';
import type { TransactionInput } from './schema';

export interface Transaction extends TransactionInput {
  id: string;
}

function useInvalidate() {
  const client = useQueryClient();
  return () =>
    Promise.all([
      client.invalidateQueries({ queryKey: ['transactions'] }),
      client.invalidateQueries({ queryKey: ['recent-categories'] }),
    ]);
}

/** Insere ignorando o id repetido (duplo toque, nova tentativa): o banco faz `on conflict do nothing`. */
async function insertOnce(row: Transaction) {
  const supabase = await loadSupabase();
  const { error } = await supabase
    .from('transactions')
    .upsert(row, { onConflict: 'id', ignoreDuplicates: true });
  if (error) throw error;
}

export function useSaveTransaction() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: async ({ row, isNew }: { row: Transaction; isNew: boolean }) => {
      if (isNew) return insertOnce(row);
      const supabase = await loadSupabase();
      const { id, ...changes } = row;
      const { error } = await supabase.from('transactions').update(changes).eq('id', id);
      if (error) throw error;
    },
    onSuccess: invalidate,
  });
}

export function useDeleteTransaction() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: async (id: string) => {
      const supabase = await loadSupabase();
      const { error } = await supabase.from('transactions').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: invalidate,
  });
}

/** "Desfazer": recria o lançamento apagado com o mesmo id. */
export function useRestoreTransaction() {
  const invalidate = useInvalidate();
  return useMutation({ mutationFn: insertOnce, onSuccess: invalidate });
}
