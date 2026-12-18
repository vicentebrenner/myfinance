import { useQuery } from '@tanstack/react-query';
import { useSession } from '../../app/session';
import { loadSupabase } from '../auth/client';

/** Quem entrou só pelo Google não tem senha. `undefined` enquanto não sabe. */
export function useHasPassword(): boolean | undefined {
  const userId = useSession().session?.user.id;
  return useQuery({
    queryKey: ['has-password', userId],
    enabled: !!userId,
    queryFn: async () => {
      const { data, error } = await (await loadSupabase()).rpc('has_password');
      if (error) throw error;
      return data;
    },
  }).data;
}
