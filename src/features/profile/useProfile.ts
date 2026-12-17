import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSession } from '../../app/session';
import type { ThemePref } from '../../app/theme';
import { loadSupabase } from '../auth/client';

export interface Profile {
  display_name: string | null;
  theme: ThemePref;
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
        .select('display_name, theme')
        .single();
      if (error) throw error;
      return { display_name: data.display_name, theme: data.theme as ThemePref };
    },
  });
}

export function useUpdateProfile() {
  const userId = useSession().session?.user.id;
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (changes: Partial<Profile>) => {
      const supabase = await loadSupabase();
      const { error } = await supabase.from('profiles').update(changes).eq('user_id', userId!);
      if (error) throw error;
    },
    onSuccess: () => client.invalidateQueries({ queryKey: ['profile', userId] }),
  });
}
