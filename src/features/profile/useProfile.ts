import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSession } from '../../app/session';
import type { ThemePref } from '../../app/theme';
import type { Lang } from '../../lib/i18n';
import type { Currency } from '../../lib/money';
import { loadSupabase } from '../auth/client';

export interface Profile {
  display_name: string | null;
  theme: ThemePref;
  language: Lang | null;
  currency: Currency;
  news_seen: string | null;
  onboarding_done: boolean;
}

export function useProfile() {
  const userId = useSession().session?.user.id;
  return useQuery({
    queryKey: ['profile', userId],
    enabled: !!userId,
    queryFn: async (): Promise<Profile> => {
      const supabase = await loadSupabase();
      const { data, error } = await supabase
        .from('profiles')
        .select('display_name, theme, language, currency, news_seen, onboarding_done')
        .single();
      if (error) throw error;
      return {
        ...data,
        theme: data.theme as ThemePref,
        language: data.language as Lang | null,
        currency: data.currency as Currency,
      };
    },
  });
}

export function useUpdateProfile() {
  const userId = useSession().session?.user.id;
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (changes: Partial<Omit<Profile, 'language'>>) => {
      const supabase = await loadSupabase();
      const { error } = await supabase.from('profiles').update(changes).eq('user_id', userId!);
      if (error) throw error;
    },
    onSuccess: (_data, changes) => {
      // Aplica já no cache: o Início lê `onboarding_done` logo depois do primeiro acesso.
      client.setQueryData<Profile>(['profile', userId], (old) => old && { ...old, ...changes });
      return client.invalidateQueries({ queryKey: ['profile', userId] });
    },
  });
}
