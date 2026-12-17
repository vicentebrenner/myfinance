import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSession } from '../../app/session';
import { loadSupabase } from '../auth/client';

export interface Category {
  id: string;
  name: string;
  sort_order: number;
  archived_at: string | null;
}

/** Todas as categorias (ativas e arquivadas), na ordem escolhida. */
export function useCategories() {
  const userId = useSession().session?.user.id;
  return useQuery({
    queryKey: ['categories', userId],
    enabled: !!userId,
    queryFn: async (): Promise<Category[]> => {
      const supabase = await loadSupabase();
      const { data, error } = await supabase
        .from('categories')
        .select('id, name, sort_order, archived_at')
        .order('sort_order')
        .order('name');
      if (error) throw error;
      return data;
    },
  });
}

/** Até 3 categorias dos gastos lançados por último, sem repetir. */
export function useRecentCategoryIds() {
  const userId = useSession().session?.user.id;
  return useQuery({
    queryKey: ['recent-categories', userId],
    enabled: !!userId,
    queryFn: async (): Promise<string[]> => {
      const supabase = await loadSupabase();
      const { data, error } = await supabase
        .from('transactions')
        .select('category_id')
        .eq('kind', 'expense')
        .order('created_at', { ascending: false })
        .limit(20);
      if (error) throw error;
      return [...new Set(data.map((row) => row.category_id!))].slice(0, 3);
    },
  });
}

function useCategoryMutation<T>(run: (input: T) => Promise<{ error: unknown }>) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (input: T) => {
      const { error } = await run(input);
      if (error) throw error;
    },
    // O Orçamento e o Início mostram o nome e só as categorias ativas.
    onSuccess: () =>
      Promise.all([
        client.invalidateQueries({ queryKey: ['categories'] }),
        client.invalidateQueries({ queryKey: ['budget'] }),
      ]),
  });
}

export function useCreateCategory() {
  return useCategoryMutation(async ({ name, sort_order }: { name: string; sort_order: number }) =>
    (await loadSupabase()).from('categories').insert({ name, sort_order }),
  );
}

export function useRenameCategory() {
  return useCategoryMutation(async ({ id, name }: { id: string; name: string }) =>
    (await loadSupabase()).from('categories').update({ name }).eq('id', id),
  );
}

/** Arquivar ou restaurar: categoria nunca é apagada. */
export function useArchiveCategory() {
  return useCategoryMutation(async ({ id, archived }: { id: string; archived: boolean }) =>
    (await loadSupabase())
      .from('categories')
      .update({ archived_at: archived ? new Date().toISOString() : null })
      .eq('id', id),
  );
}

/** Nova ordem das ativas, numa transação só (`reorder_categories`). */
export function useReorderCategories() {
  return useCategoryMutation(async (ids: string[]) =>
    (await loadSupabase()).rpc('reorder_categories', { p_ids: ids }),
  );
}
