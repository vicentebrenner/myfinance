import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSession } from '../../app/session';
import { loadSupabase } from '../auth/client';
import { readCategorySort, sortCategories } from './sortCategories';

export interface Category {
  id: string;
  name: string;
  sort_order: number;
  archived_at: string | null;
  color: string;
  icon: string;
  created_at: string;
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
        .select('id, name, sort_order, archived_at, color, icon, created_at')
        .order('sort_order')
        .order('name');
      if (error) throw error;
      return data;
    },
  });
}

/** Categorias por id, para mostrar cor e ícone. */
export function useCategoryMap() {
  const data = useCategories().data;
  return useMemo(() => new Map(data?.map((c) => [c.id, c])), [data]);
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

export interface CategoryLook {
  name: string;
  color: string;
  icon: string;
}

/** Sem cor e ícone, o banco escolhe pelo nome. */
export function useCreateCategory() {
  return useCategoryMutation(
    async (row: Partial<CategoryLook> & { name: string; sort_order: number }) =>
      // Os tipos gerados não sabem que um trigger preenche cor e ícone.
      (await loadSupabase()).from('categories').insert(row as CategoryLook & typeof row),
  );
}

export function useUpdateCategory() {
  return useCategoryMutation(async ({ id, ...changes }: CategoryLook & { id: string }) =>
    (await loadSupabase()).from('categories').update(changes).eq('id', id),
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

/** Quantos dos últimos lançamentos usam cada categoria. Só busca quando a ordem precisa. */
export function useCategoryUsage(enabled: boolean) {
  const userId = useSession().session?.user.id;
  return useQuery({
    queryKey: ['recent-categories', userId, 'usage'],
    enabled: enabled && !!userId,
    queryFn: async (): Promise<Map<string, number>> => {
      const supabase = await loadSupabase();
      const { data, error } = await supabase
        .from('transactions')
        .select('category_id')
        .eq('kind', 'expense')
        .order('created_at', { ascending: false })
        .limit(1000);
      if (error) throw error;
      const usage = new Map<string, number>();
      for (const { category_id: id } of data) if (id) usage.set(id, (usage.get(id) ?? 0) + 1);
      return usage;
    },
  });
}

/** Categorias para escolher num formulário, na ordem preferida; a atual aparece mesmo arquivada. */
export function useCategoryOptions(currentId?: string | null): Category[] {
  const [sort] = useState(readCategorySort);
  const usage = useCategoryUsage(sort === 'used').data;
  const all = useCategories().data ?? [];
  return sortCategories(
    all.filter((c) => !c.archived_at || c.id === currentId),
    sort,
    usage,
  );
}
