import { useInfiniteQuery } from '@tanstack/react-query';
import { useSession } from '../../app/session';
import { loadSupabase } from '../auth/client';
import type { Transaction } from './api';

/** Linha da lista: vem com a data de criação, usada para marcar o que entrou depois do fechamento. */
export type ListedTransaction = Transaction & { created_at: string };

export const PAGE_SIZE = 50;

export type Sort = 'date_desc' | 'date_asc' | 'amount_desc' | 'amount_asc';

export interface TransactionFilters {
  from: string;
  to: string;
  kind: Transaction['kind'] | null;
  categoryId: string | null;
  search: string;
  sort: Sort;
}

type Cursor =
  { p_after_date: string; p_after_id: string } | { p_after_amount: number; p_after_id: string };

/** Cursor da próxima página: a última linha desta. Página incompleta é a última. */
export function nextPageParam(page: Transaction[], sort: Sort): Cursor | undefined {
  if (page.length < PAGE_SIZE) return undefined;
  const last = page[page.length - 1]!;
  return sort.startsWith('date')
    ? { p_after_date: last.occurred_on, p_after_id: last.id }
    : { p_after_amount: last.amount_cents, p_after_id: last.id };
}

export function useTransactionList(filters: TransactionFilters) {
  const userId = useSession().session?.user.id;
  return useInfiniteQuery({
    queryKey: ['transactions', userId, filters],
    enabled: !!userId,
    initialPageParam: undefined as Cursor | undefined,
    queryFn: async ({ pageParam }): Promise<ListedTransaction[]> => {
      const supabase = await loadSupabase();
      const { data, error } = await supabase.rpc('list_transactions', {
        p_from: filters.from,
        p_to: filters.to,
        ...(filters.kind && { p_kind: filters.kind }),
        ...(filters.categoryId && { p_category_id: filters.categoryId }),
        ...(filters.search && { p_search: filters.search }),
        p_sort: filters.sort,
        p_limit: PAGE_SIZE,
        ...pageParam,
      });
      if (error) throw error;
      return data as ListedTransaction[];
    },
    getNextPageParam: (page) => nextPageParam(page, filters.sort),
  });
}
