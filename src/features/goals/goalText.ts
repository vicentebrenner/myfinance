import { monthInText, monthOf, todaySP } from '../../lib/dates';
import { formatBRL } from '../../lib/money';
import type { Goal } from './api';
import { tr } from '../../lib/i18n';

/** Frase do ritmo da caixinha; o valor por mês vem do banco (`goal_balances`). */
export function goalPaceText(goal: Goal, today = todaySP()): string | null {
  if (goal.balance_cents >= goal.target_cents) return tr('Alvo atingido.', 'Target reached.');
  const missing = tr(
    `Faltam ${formatBRL(goal.target_cents - goal.balance_cents)}`,
    `${formatBRL(goal.target_cents - goal.balance_cents)} to go`,
  );
  if (!goal.deadline_month || goal.monthly_cents === null) return `${missing}.`;
  if (goal.deadline_month < monthOf(today))
    return tr(`O prazo passou. ${missing}.`, `The deadline has passed. ${missing}.`);
  const month = monthInText(goal.deadline_month);
  return tr(
    `Guarde ${formatBRL(goal.monthly_cents)} por mês até ${month}.`,
    `Save ${formatBRL(goal.monthly_cents)} a month until ${month}.`,
  );
}
