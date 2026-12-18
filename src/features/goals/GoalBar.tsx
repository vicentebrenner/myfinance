import type { Goal } from './api';
import { tr } from '../../lib/i18n';

/** Progresso até o alvo. `<progress>` nativo: sem estilo inline (CSP). */
export function GoalBar({ goal }: { goal: Goal }) {
  return (
    <progress
      aria-label={tr(`Progresso de ${goal.name}`, `Progress of ${goal.name}`)}
      max={goal.target_cents}
      value={Math.min(goal.balance_cents, goal.target_cents)}
      className="h-2 w-full overflow-hidden rounded-full [&::-moz-progress-bar]:bg-primary [&::-webkit-progress-bar]:bg-track [&::-webkit-progress-value]:bg-primary"
    />
  );
}
