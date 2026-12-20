import { monthInText, monthOf, todaySP } from '../../lib/dates';
import { formatMoney } from '../../lib/money';
import type { Goal } from './api';
import { tr } from '../../lib/i18n';

/** Frase do ritmo da caixinha; o valor por mês vem do banco (`goal_balances`). */
export function goalPaceText(goal: Goal, today = todaySP()): string | null {
  if (goal.balance_cents >= goal.target_cents) return tr('Meta atingida.', 'Target reached.');
  const missing = tr(
    `Faltam ${formatMoney(goal.target_cents - goal.balance_cents)}`,
    `${formatMoney(goal.target_cents - goal.balance_cents)} to go`,
  );
  if (!goal.deadline_month || goal.monthly_cents === null) return `${missing}.`;
  if (goal.deadline_month < monthOf(today))
    return tr(`O prazo passou. ${missing}.`, `The deadline has passed. ${missing}.`);
  const month = monthInText(goal.deadline_month);
  return tr(
    `Guarde ${formatMoney(goal.monthly_cents)} por mês até ${month}.`,
    `Save ${formatMoney(goal.monthly_cents)} a month until ${month}.`,
  );
}

/** Antes de salvar: quanto guardar por mês até o prazo. Mesma conta de `goal_balances`. */
export function planText(
  targetCents: number | null,
  deadline: string,
  balanceCents: number,
  today = todaySP(),
): string | null {
  if (targetCents === null || !deadline || balanceCents >= targetCents) return null;
  const index = (month: string) => Number(month.slice(0, 4)) * 12 + Number(month.slice(5, 7));
  const months = index(deadline) - index(today) + 1;
  if (months < 1) return null;
  const amount = formatMoney(Math.ceil((targetCents - balanceCents) / months));
  return months === 1
    ? tr(
        `Guarde ${amount} ainda este mês para chegar na meta.`,
        `Save ${amount} this month to reach your target.`,
      )
    : tr(
        `Guarde ${amount} por mês durante ${months} meses para chegar na meta no prazo.`,
        `Save ${amount} a month for ${months} months to reach your target on time.`,
      );
}
