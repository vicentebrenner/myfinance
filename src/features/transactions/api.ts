import { useMutation, useQueryClient } from '@tanstack/react-query';
import { NotFoundError } from '../../lib/errors';
import { loadDb } from '../auth/client';
import type { TransactionInput } from './schema';

export interface Transaction extends TransactionInput {
  id: string;
  /** O mesmo em todas as parcelas de uma compra no cartão. */
  purchase_id?: string | null;
  /** Da importação: o código do banco e o lote, para reconhecer e desfazer. */
  external_id?: string | null;
  import_id?: string | null;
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
async function insertOnce(rows: Transaction[]) {
  const db = await loadDb();
  // Só as colunas que o app pode gravar: a linha vinda da lista também traz user_id e datas do banco.
  const lines = rows.map((r) => ({
    id: r.id,
    kind: r.kind,
    amount_cents: r.amount_cents,
    category_id: r.category_id,
    occurred_on: r.occurred_on,
    description: r.description,
    warranty_until: r.warranty_until,
    card_id: r.card_id,
    purchase_id: r.purchase_id ?? null,
    external_id: r.external_id ?? null,
    import_id: r.import_id ?? null,
  }));
  const { error } = await db
    .from('transactions')
    .upsert(lines, { onConflict: 'id', ignoreDuplicates: true });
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
      if (isNew) await insertOnce([row]);
      if (isNew && !retry) return;
      const db = await loadDb();
      const { data, error } = await db
        .from('transactions')
        .update({
          kind: row.kind,
          amount_cents: row.amount_cents,
          category_id: row.category_id,
          occurred_on: row.occurred_on,
          description: row.description,
          warranty_until: row.warranty_until,
          card_id: row.card_id,
        })
        .eq('id', row.id)
        .select('id');
      if (error) throw error;
      if (data.length === 0) throw new NotFoundError();
    },
    onSuccess: invalidate,
  });
}

/** Compra parcelada: todas as parcelas de uma vez. Reenviar troca as que já entraram. */
export function useSaveInstallments() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: async ({ rows, retry }: { rows: Transaction[]; retry: boolean }) => {
      if (retry) await removePurchase(rows[0]!.purchase_id!);
      await insertOnce(rows);
    },
    onSuccess: invalidate,
  });
}

/** Apaga todas as parcelas e devolve o que apagou, para poder desfazer. */
async function removePurchase(purchaseId: string) {
  const db = await loadDb();
  const { data, error } = await db
    .from('transactions')
    .delete()
    .eq('purchase_id', purchaseId)
    .select('*');
  if (error) throw error;
  return data as Transaction[];
}

export function useDeletePurchase() {
  const invalidate = useInvalidate();
  return useMutation({ mutationFn: removePurchase, onSuccess: invalidate });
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

/** "Desfazer": recria os lançamentos apagados com os mesmos ids. */
export function useRestoreTransaction() {
  const invalidate = useInvalidate();
  return useMutation({ mutationFn: insertOnce, onSuccess: invalidate });
}
