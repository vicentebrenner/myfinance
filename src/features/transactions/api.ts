import { useMutation, useQueryClient } from '@tanstack/react-query';
import { NotFoundError } from '../../lib/errors';
import { loadDb } from '../auth/client';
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
      client.invalidateQueries({ queryKey: ['summary'] }),
      client.invalidateQueries({ queryKey: ['budget'] }),
      client.invalidateQueries({ queryKey: ['spending'] }),
      client.invalidateQueries({ queryKey: ['history'] }),
    ]);
}

/** Insere ignorando o id repetido (duplo toque, nova tentativa): o banco faz `on conflict do nothing`. */
async function insertOnce(row: Transaction) {
  const db = await loadDb();
  // Só as colunas que o app pode gravar: a linha vinda da lista também traz user_id e datas do banco.
  const { id, kind, amount_cents, category_id, occurred_on, description, warranty_until } = row;
  const { error } = await db
    .from('transactions')
    .upsert(
      { id, kind, amount_cents, category_id, occurred_on, description, warranty_until },
      { onConflict: 'id', ignoreDuplicates: true },
    );
  if (error) throw error;
}

export function useSaveTransaction() {
  const invalidate = useInvalidate();
  return useMutation({
    /** `retry`: o envio anterior pode ter gravado valores antigos com o mesmo id, então atualiza também. */
    mutationFn: async ({
      row,
      isNew,
      retry,
    }: {
      row: Transaction;
      isNew: boolean;
      retry?: boolean;
    }) => {
      if (isNew) await insertOnce(row);
      if (isNew && !retry) return;
      const db = await loadDb();
      const { id, kind, amount_cents, category_id, occurred_on, description, warranty_until } = row;
      const { data, error } = await db
        .from('transactions')
        .update({ kind, amount_cents, category_id, occurred_on, description, warranty_until })
        .eq('id', id)
        .select('id');
      if (error) throw error;
      if (data.length === 0) throw new NotFoundError();
    },
    onSuccess: invalidate,
  });
}

export function useDeleteTransaction() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: async (id: string) => {
      const db = await loadDb();
      const { error } = await db.from('transactions').delete().eq('id', id);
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
