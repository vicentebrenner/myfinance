import { addMonths, monthOf, todaySP } from '../../lib/dates';
import { tr } from '../../lib/i18n';
import type { Goal, Movement } from './api';

export type PaceMovement = Pick<Movement, 'goal_id' | 'kind' | 'amount_cents' | 'occurred_on'>;

const MAX_MONTHS = 120;
const index = (month: string) => Number(month.slice(0, 4)) * 12 + Number(month.slice(5, 7));

/** Primeiro mês da janela usada no ritmo: os últimos 6, contando o atual. */
export const paceStart = (today = todaySP()) => addMonths(monthOf(today), -5);

/** Meses até a meta, guardando por mês a média da janela. `null` sem ritmo ou longe demais. */
export function monthsToTarget(goal: Goal, movements: PaceMovement[], today = todaySP()) {
  const current = monthOf(today);
  const own = movements.filter(
    (m) =>
      m.goal_id === goal.id &&
      m.occurred_on >= paceStart(today) &&
      monthOf(m.occurred_on) <= current,
  );
  if (own.length === 0 || goal.balance_cents >= goal.target_cents) return null;
  const first = own.map((m) => monthOf(m.occurred_on)).sort()[0]!;
  const net = own.reduce(
    (sum, m) => sum + (m.kind === 'deposit' ? m.amount_cents : -m.amount_cents),
    0,
  );
  if (net <= 0) return null;
  const perMonth = net / (index(current) - index(first) + 1);
  const months = Math.ceil((goal.target_cents - goal.balance_cents) / perMonth);
  return months > MAX_MONTHS ? null : months;
}

/** Só para caixinha aberta e sem prazo. */
export function goalEstimateText(goal: Goal, movements: PaceMovement[], today = todaySP()) {
  if (goal.deadline_month || goal.archived_at) return null;
  const months = monthsToTarget(goal, movements, today);
  if (months === null) return null;
  return months === 1
    ? tr('No ritmo atual, chega lá em 1 mês.', "At this pace, you'll get there in 1 month.")
    : tr(
        `No ritmo atual, chega lá em ${months} meses.`,
        `At this pace, you'll get there in ${months} months.`,
      );
}
