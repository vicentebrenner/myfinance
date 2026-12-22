import { useQuery } from '@tanstack/react-query';
import { useSession } from '../../app/session';
import type { Database } from '../../types/database';
import { loadDb } from '../auth/client';

export type ForecastMonth = Database['public']['Functions']['forecast']['Returns'][number];

/** Seis meses depois do atual. A chave começa com 'summary': o que muda a sobra muda a previsão. */
export function useForecast() {
  const userId = useSession().session?.user.id;
  return useQuery({
    queryKey: ['summary', userId, 'forecast'],
    enabled: !!userId,
    queryFn: async (): Promise<ForecastMonth[]> => {
      const db = await loadDb();
      const { data, error } = await db.rpc('forecast');
      if (error) throw error;
      return data;
    },
  });
}
