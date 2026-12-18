import { useQuery } from '@tanstack/react-query';
import { useSession } from '../../app/session';
import { loadSupabase } from '../auth/client';

export interface Suggestion {
  description: string;
  category_id: string;
  amount_cents: number;
}

type Row = { description: string | null; category_id: string | null; amount_cents: number };

/** Gastos que se repetem, do mais frequente ao menos, com o valor mais recente. `rows` vem do mais novo. */
export function frequentExpenses(rows: Row[], max = 4): Suggestion[] {
  const groups = new Map<string, { suggestion: Suggestion; count: number }>();
  for (const { description, category_id, amount_cents } of rows) {
    const name = description?.trim();
    if (!name || !category_id) continue;
    const key = `${category_id}:${name.toLowerCase()}`;
    const group = groups.get(key);
    if (group) group.count += 1;
    else
      groups.set(key, { suggestion: { description: name, category_id, amount_cents }, count: 1 });
  }
  return [...groups.values()]
    .filter((g) => g.count > 1)
    .sort((a, b) => b.count - a.count)
    .slice(0, max)
    .map((g) => g.suggestion);
}

export function useSuggestions(enabled: boolean) {
  const userId = useSession().session?.user.id;
  return useQuery({
    queryKey: ['transactions', userId, 'suggestions'],
    enabled: enabled && !!userId,
    queryFn: async (): Promise<Suggestion[]> => {
      const supabase = await loadSupabase();
      const { data, error } = await supabase
        .from('transactions')
        .select('description, category_id, amount_cents')
        .eq('kind', 'expense')
        .order('occurred_on', { ascending: false })
        .order('created_at', { ascending: false })
        .limit(200);
      if (error) throw error;
      return frequentExpenses(data);
    },
  });
}
