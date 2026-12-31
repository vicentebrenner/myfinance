import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSession } from '../../app/session';
import { addMonths, monthOf, todaySP } from '../../lib/dates';
import { loadDb } from '../auth/client';
import { fetchAll } from '../export/exportData';
import type { Bill } from './find';

/** Dois anos e pouco, para comparar uma cobrança anual com a anterior. */
const MONTHS = 26;

/** Gastos fixos da conta, com os valores de cada época. */
export async function fetchBills(): Promise<Bill[]> {
  const db = await loadDb();
  const [items, amounts] = await Promise.all([
    fetchAll((from, to) =>
      db
        .from('recurring_items')
        .select('id, name, start_month, end_month, every_months, every_weeks, first_day')
        .eq('kind', 'expense')
        .order('id')
        .range(from, to),
    ),
    fetchAll((from, to) =>
      db
        .from('recurring_amounts')
        .select('item_id, effective_month, amount_cents, installments')
        .order('id')
        .range(from, to),
    ),
  ]);
  return items.map(({ id, ...item }) => ({
    ...item,
    amounts: amounts.filter((a) => a.item_id === id),
  }));
}

export function useBills() {
  const userId = useSession().session?.user.id;
  return useQuery({
    // Começa com 'recurring': criar ou mudar um fixo atualiza a lista.
    queryKey: ['recurring', userId, 'bills'],
    enabled: !!userId,
    queryFn: fetchBills,
  });
}

/** Gastos de onde saem as assinaturas. */
export function useCharges() {
  const userId = useSession().session?.user.id;
  return useQuery({
    queryKey: ['transactions', userId, 'charges'],
    enabled: !!userId,
    queryFn: async () => {
      const db = await loadDb();
      return fetchAll((from, to) =>
        db
          .from('transactions')
          .select('id, occurred_on, description, amount_cents, category_id')
          .eq('kind', 'expense')
          .not('description', 'is', null)
          // Parcela também repete todo mês, mas não é assinatura.
          .is('purchase_id', null)
          .gte('occurred_on', addMonths(monthOf(todaySP()), -MONTHS))
          .order('id')
          .range(from, to),
      );
    },
  });
}

/** O que a pessoa disse que não é assinatura ou cobrança repetida. */
export function useDismissed() {
  const userId = useSession().session?.user.id;
  const client = useQueryClient();
  const queryKey = ['dismissed-charges', userId];
  const query = useQuery({
    queryKey,
    enabled: !!userId,
    queryFn: async (): Promise<string[]> => {
      const db = await loadDb();
      const rows = await fetchAll((from, to) =>
        db.from('dismissed_charges').select('key').order('key').range(from, to),
      );
      return rows.map((r) => r.key);
    },
  });
  const change = useMutation({
    mutationFn: async ({ key, dismissed }: { key: string; dismissed: boolean }) => {
      const table = (await loadDb()).from('dismissed_charges');
      const { error } = dismissed
        ? await table.upsert({ key }, { onConflict: 'user_id,key', ignoreDuplicates: true })
        : await table.delete().eq('key', key);
      if (error) throw error;
    },
    onSuccess: () => client.invalidateQueries({ queryKey }),
  });
  return { query, change };
}
