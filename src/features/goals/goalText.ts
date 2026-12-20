import { addMonths, monthInText, monthOf, todaySP } from '../../lib/dates';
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
  const amount = formatMoney(goal.monthly_cents);
  if (goal.deadline_month === monthOf(today))
    return tr(`Guarde ${amount} ainda este mês.`, `Save ${amount} this month.`);
  if (!goal.saved_this_month)
    return tr(`Guarde ${amount} por mês até ${month}.`, `Save ${amount} a month until ${month}.`);
  // O mês atual já teve depósito: o resto se divide só pelos próximos.
  const next = addMonths(monthOf(today), 1);
  return goal.deadline_month === next
    ? tr(`Guarde ${amount} em ${month}.`, `Save ${amount} in ${month}.`)
    : tr(
        `A partir de ${monthInText(next)}, guarde ${amount} por mês até ${month}.`,
        `Starting ${monthInText(next)}, save ${amount} a month until ${month}.`,
      );
}

/** Antes de salvar: quanto guardar por mês até o prazo. Mesma conta de `goal_balances`. */
export function planText(
  targetCents: number | null,
  deadline: string,
  balanceCents: number,
  savedThisMonth: boolean,
  today = todaySP(),
): string | null {
  if (targetCents === null || !deadline || balanceCents >= targetCents) return null;
  const index = (month: string) => Number(month.slice(0, 4)) * 12 + Number(month.slice(5, 7));
  const left = index(deadline) - index(today);
  if (left < 0) return null;
  const months = savedThisMonth ? Math.max(left, 1) : left + 1;
  const amount = formatMoney(Math.ceil((targetCents - balanceCents) / months));
  if (savedThisMonth && left > 0)
    return months === 1
      ? tr(
          `Guarde ${amount} no mês que vem para chegar na meta.`,
          `Save ${amount} next month to reach your target.`,
        )
      : tr(
          `Guarde ${amount} por mês nos próximos ${months} meses para chegar na meta no prazo.`,
          `Save ${amount} a month for the next ${months} months to reach your target on time.`,
        );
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
