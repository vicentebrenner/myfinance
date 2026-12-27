import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSession } from '../../app/session';
import { NotFoundError } from '../../lib/errors';
import type { Database } from '../../types/database';
import { loadDb } from '../auth/client';
import { paceStart, type PaceMovement } from './goalPace';

type Tables = Database['public']['Tables'];
// A view não diz ao gerador que saldo e contagem nunca são nulos.
export type Goal = Omit<
  Database['public']['Views']['goal_balances']['Row'],
  'balance_cents' | 'movement_count'
> & { balance_cents: number; movement_count: number };
export type Movement = Omit<Tables['savings_movements']['Row'], 'kind'> & {
  kind: 'deposit' | 'withdrawal';
};
export type GoalInput = Pick<Goal, 'name' | 'target_cents' | 'deadline_month'>;

/** Caixinhas com saldo e quanto guardar por mês (calculados no banco). Abertas primeiro. */
export function useGoals() {
  const userId = useSession().session?.user.id;
  return useQuery({
    queryKey: ['goals', userId],
    enabled: !!userId,
    queryFn: async (): Promise<Goal[]> => {
      const db = await loadDb();
      const { data, error } = await db
        .from('goal_balances')
        .select('*')
        .order('created_at')
        .order('id');
      if (error) throw error;
      return data as Goal[];
    },
  });
}

export function useGoalMovements(goalId: string) {
  const userId = useSession().session?.user.id;
  return useQuery({
    queryKey: ['goal-movements', userId, goalId],
    enabled: !!userId,
    queryFn: async (): Promise<Movement[]> => {
      const db = await loadDb();
      const { data, error } = await db
        .from('savings_movements')
        .select('*')
        .eq('goal_id', goalId)
        .order('occurred_on', { ascending: false })
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data as Movement[];
    },
  });
}

/** Movimentações recentes de todas as caixinhas, para estimar o ritmo. */
export function useRecentMovements() {
  const userId = useSession().session?.user.id;
  return useQuery({
    queryKey: ['goal-movements', userId, 'recent'],
    enabled: !!userId,
    queryFn: async (): Promise<PaceMovement[]> => {
      const db = await loadDb();
      const { data, error } = await db
        .from('savings_movements')
        .select('goal_id, kind, amount_cents, occurred_on')
        .gte('occurred_on', paceStart())
        .order('occurred_on', { ascending: false });
      if (error) throw error;
      return data as PaceMovement[];
    },
  });
}

function useGoalMutation<T>(run: (input: T) => Promise<void>) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: run,
    onSuccess: () =>
      Promise.all(
        ['goals', 'goal-movements', 'summary', 'history'].map((key) =>
          client.invalidateQueries({ queryKey: [key] }),
        ),
      ),
  });
}

/** Cria (com o id dado; repetir o mesmo id não duplica) ou edita. */
export function useSaveGoal() {
  return useGoalMutation(
    async ({ id, input, isNew }: { id: string; input: GoalInput; isNew: boolean }) => {
      const db = await loadDb();
      if (isNew) {
        const { error } = await db.from('savings_goals').insert({ id, ...input });
        if (error && error.code !== '23505') throw error;
        return;
      }
      const { data, error } = await db
        .from('savings_goals')
        .update(input)
        .eq('id', id)
        .select('id');
      if (error) throw error;
      if (data.length === 0) throw new NotFoundError();
    },
  );
}

/** Só para caixinha sem movimentação; com movimentação o banco recusa (use Encerrar). */
export function useDeleteGoal() {
  return useGoalMutation(async (id: string) => {
    const db = await loadDb();
    const { error } = await db.from('savings_goals').delete().eq('id', id);
    if (error) throw error;
  });
}

/** Apaga a caixinha encerrada e as movimentações dela. */
export function useDeleteClosedGoal() {
  return useGoalMutation(async (id: string) => {
    const db = await loadDb();
    const { error } = await db.rpc('delete_closed_goal', { p_goal: id });
    if (error) throw error;
  });
}

export function useCloseGoal() {
  return useGoalMutation(async (id: string) => {
    const db = await loadDb();
    const { error } = await db.rpc('close_goal', { p_goal: id });
    if (error) throw error;
  });
}

/** Guardar ou resgatar. O mesmo id (nova tentativa ou "Desfazer") não duplica. */
export function useMoveGoal() {
  return useGoalMutation(
    async (m: Pick<Movement, 'id' | 'goal_id' | 'kind' | 'amount_cents' | 'occurred_on'>) => {
      const db = await loadDb();
      const { error } = await db.rpc(m.kind === 'deposit' ? 'goal_deposit' : 'goal_withdraw', {
        p_id: m.id,
        p_goal: m.goal_id,
        p_amount_cents: m.amount_cents,
        p_on: m.occurred_on,
      });
      if (error) throw error;
    },
  );
}

export function useDeleteMovement() {
  return useGoalMutation(async (id: string) => {
    const db = await loadDb();
    const { error } = await db.rpc('delete_goal_movement', { p_id: id });
    if (error) throw error;
  });
}

/** Corrige o valor de uma movimentação; o banco recusa se o saldo ficar negativo em algum dia. */
export function useUpdateMovement() {
  return useGoalMutation(async ({ id, amount_cents }: { id: string; amount_cents: number }) => {
    const db = await loadDb();
    const { error } = await db.rpc('update_goal_movement', {
      p_id: id,
      p_amount_cents: amount_cents,
    });
    if (error) throw error;
  });
}
