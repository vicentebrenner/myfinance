import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSession } from '../../app/session';
import { loadDb } from '../auth/client';
import type { Notification } from './notificationText';

/** Alertas não lidos. A chave começa com 'summary': pagar, lançar, guardar ou fechar muda os alertas. */
export function useNotifications() {
  const user = useSession().session?.user;
  const userId = user?.id;
  return useQuery({
    queryKey: ['summary', userId, 'notifications'],
    enabled: !!userId,
    queryFn: async (): Promise<Notification[]> => {
      const db = await loadDb();
      const { data, error } = await db.rpc('notifications');
      if (error) throw error;
      const alerts = data as Notification[];
      // Na demonstração ninguém precisa fechar o mês passado.
      return user?.demo ? alerts.filter((n) => n.kind !== 'closing') : alerts;
    },
  });
}

export function useMarkRead() {
  const client = useQueryClient();
  const userId = useSession().session?.user.id;
  return useMutation({
    mutationFn: async (keys: string[]) => {
      const db = await loadDb();
      const { error } = await db.rpc('mark_notifications_read', { p_keys: keys });
      if (error) throw error;
    },
    onSuccess: () => client.invalidateQueries({ queryKey: ['summary', userId, 'notifications'] }),
  });
}
