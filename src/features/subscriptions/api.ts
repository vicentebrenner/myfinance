import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useSession } from '../../app/session';
import { addMonths, monthOf, todaySP } from '../../lib/dates';
import { loadDb } from '../auth/client';
import { fetchAll } from '../export/exportData';
import type { Bill } from './find';

const MONTHS = 6;

/** Gastos fixos da conta, com os valores de cada época. */
export async function fetchBills(): Promise<Bill[]> {
  const db = await loadDb();
  const [items, amounts] = await Promise.all([
    fetchAll((from, to) =>
      db
        .from('recurring_items')
        .select('id, name, start_month, end_month')
        .eq('kind', 'expense')
        .order('id')
        .range(from, to),
    ),
    fetchAll((from, to) =>
      db
        .from('recurring_amounts')
        .select('item_id, effective_month, amount_cents')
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

/** Gastos dos últimos meses, de onde saem as assinaturas. */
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
          .gte('occurred_on', addMonths(monthOf(todaySP()), -MONTHS))
          .order('id')
          .range(from, to),
      );
    },
  });
}

/** O que a pessoa disse que não é assinatura ou cobrança repetida, guardado neste aparelho. */
export function useDismissed() {
  const storageKey = `myfinance.assinaturas.${useSession().session?.user.id}`;
  const [keys, setKeys] = useState<string[]>(() => {
    try {
      const saved: unknown = JSON.parse(localStorage.getItem(storageKey) ?? '[]');
      return Array.isArray(saved) ? saved.map(String) : [];
    } catch {
      return [];
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(keys));
    } catch {
      // Sem armazenamento, vale só até fechar a página.
    }
  }, [storageKey, keys]);
  return {
    has: (key: string) => keys.includes(key),
    add: (key: string) => setKeys((all) => [...all, key]),
    remove: (key: string) => setKeys((all) => all.filter((k) => k !== key)),
  };
}
