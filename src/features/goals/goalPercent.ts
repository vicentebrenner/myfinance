import type { Goal } from './api';

/** Quanto da meta já foi guardado, de 0 a 100. Só chega a 100 quando a meta é atingida. */
export function goalPercent(goal: Pick<Goal, 'balance_cents' | 'target_cents'>): number {
  if (goal.target_cents <= 0) return 0;
  return Math.min(100, Math.floor((goal.balance_cents / goal.target_cents) * 100));
}
