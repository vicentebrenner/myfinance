import { useQuery } from '@tanstack/react-query';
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
