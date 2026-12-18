import { formatMonth, monthOf, todaySP } from '../../lib/dates';
import { formatBRL } from '../../lib/money';
import type { Goal } from './api';

/** Frase do ritmo da caixinha; o valor por mês vem do banco (`goal_balances`). */
export function goalPaceText(goal: Goal, today = todaySP()): string | null {
  if (goal.balance_cents >= goal.target_cents) return 'Alvo atingido.';
  const missing = `Faltam ${formatBRL(goal.target_cents - goal.balance_cents)}`;
  if (!goal.deadline_month || goal.monthly_cents === null) return `${missing}.`;
  if (goal.deadline_month < monthOf(today)) return `O prazo passou. ${missing}.`;
  const month = formatMonth(goal.deadline_month).toLowerCase();
  return `Guarde ${formatBRL(goal.monthly_cents)} por mês até ${month}.`;
}
