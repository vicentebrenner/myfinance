import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSession } from '../../app/session';
import { addDays, monthOf, todaySP } from '../../lib/dates';
import type { Database } from '../../types/database';
import { loadDb } from '../auth/client';
import type { ListedTransaction } from '../transactions/useTransactionList';

export type CreditCard = Database['public']['Tables']['cards']['Row'];
export type CardInput = Pick<CreditCard, 'name' | 'closing_day' | 'due_day'>;
export type Bill = Omit<
  Database['public']['Functions']['card_bills']['Returns'][number],
  'paid_on' | 'paid_cents' | 'status'
> & {
  paid_on: string | null;
  /** Quanto a fatura somava ao marcar como paga. */
  paid_cents: number | null;
  status: 'open' | 'closed' | 'late' | 'paid' | 'past';
};

// As chaves começam com 'transactions': lançar, importar ou apagar muda as faturas.
export function useCards() {
  const userId = useSession().session?.user.id;
  return useQuery({
    queryKey: ['transactions', userId, 'cards'],
    enabled: !!userId,
    queryFn: async (): Promise<CreditCard[]> => {
      const db = await loadDb();
      const { data, error } = await db.from('cards').select('*').order('created_at');
      if (error) throw error;
      return data;
    },
  });
}

export function useCardBills() {
  const userId = useSession().session?.user.id;
  return useQuery({
    queryKey: ['transactions', userId, 'card-bills'],
    enabled: !!userId,
    queryFn: async (): Promise<Bill[]> => {
      const db = await loadDb();
      const { data, error } = await db.rpc('card_bills');
      if (error) throw error;
      return data as Bill[];
    },
  });
}

/** Compras de uma fatura, da mais nova para a mais antiga. */
export function useBillPurchases(bill: Bill | undefined) {
  const userId = useSession().session?.user.id;
  return useQuery({
    queryKey: ['transactions', userId, 'card-bill', bill?.card_id, bill?.closes_on],
    enabled: !!userId && !!bill,
    queryFn: async () => {
      const db = await loadDb();
      const { data, error } = await db
        .from('transactions')
        .select('*')
        .eq('card_id', bill!.card_id)
        .gte('occurred_on', bill!.starts_on)
        .lte('occurred_on', addDays(bill!.closes_on, -1))
        .order('occurred_on', { ascending: false })
        .order('id');
      if (error) throw error;
      return data as ListedTransaction[];
    },
  });
}

function useCardMutation<T>(run: (input: T) => Promise<void>) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: run,
    onSuccess: () =>
      Promise.all([
        client.invalidateQueries({ queryKey: ['transactions'] }),
        client.invalidateQueries({ queryKey: ['summary'] }),
      ]),
  });
}

export function useSaveCard() {
  return useCardMutation(
    async ({ id, isNew, card }: { id: string; isNew: boolean; card: CardInput }) => {
      const db = await loadDb();
      const { error } = isNew
        ? await db
            .from('cards')
            .upsert({ id, ...card }, { onConflict: 'id', ignoreDuplicates: true })
        : await db.from('cards').update(card).eq('id', id);
      if (error) throw error;
    },
  );
}

/** As compras ficam, só deixam de ter cartão. */
export function useDeleteCard() {
  return useCardMutation(async (id: string) => {
    const db = await loadDb();
    const { error } = await db.from('cards').delete().eq('id', id);
    if (error) throw error;
  });
}

export function usePayBill() {
  return useCardMutation(async ({ bill, paid }: { bill: Bill; paid: boolean }) => {
    const db = await loadDb();
    const { card_id } = bill;
    // O mês do fechamento: mudar o vencimento do cartão não troca a fatura paga.
    const month = monthOf(bill.closes_on);
    const { error } = paid
      ? await db
          .from('card_payments')
          .upsert(
            { card_id, month, paid_on: todaySP(), amount_cents: bill.total_cents },
            { onConflict: 'card_id,month', ignoreDuplicates: true },
          )
      : await db.from('card_payments').delete().eq('card_id', card_id).eq('month', month);
    if (error) throw error;
  });
}
