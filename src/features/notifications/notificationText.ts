import {
  formatDate,
  formatDayMonth,
  formatMonth,
  monthInText,
  monthNameInText,
} from '../../lib/dates';
import { formatMoney } from '../../lib/money';
import { tr } from '../../lib/i18n';

interface Base {
  key: string;
}
export type Notification = Base &
  (
    | {
        kind: 'late' | 'due' | 'card_late' | 'card_due' | 'yearly';
        ref_id: string;
        month: string;
        name: string;
        amount_cents: number;
        due_on: string;
      }
    | {
        kind: 'budget_80' | 'budget_over' | 'goal_behind' | 'review';
        ref_id: string;
        month: string;
        name: string;
        amount_cents: number;
      }
    | { kind: 'goal_reached'; ref_id: string; name: string; amount_cents: number }
    | { kind: 'warranty'; ref_id: string; month: string; name: string; due_on: string }
    | { kind: 'closing'; month: string }
  );

export function notificationText(n: Notification): { title: string; detail: string; to: string } {
  switch (n.kind) {
    case 'late':
    case 'due':
      return {
        title:
          n.kind === 'late'
            ? tr(`${n.name} está atrasado`, `${n.name} is late`)
            : tr(`${n.name} vence em breve`, `${n.name} is due soon`),
        detail: tr(
          `${formatMoney(n.amount_cents)} · ${n.kind === 'late' ? 'venceu' : 'vence'} em ${formatDayMonth(n.due_on)}`,
          `${formatMoney(n.amount_cents)} · ${n.kind === 'late' ? 'was due' : 'due'} on ${formatDayMonth(n.due_on)}`,
        ),
        to: `/fixos?mes=${n.month.slice(0, 7)}`,
      };
    case 'yearly':
      return {
        title: tr(
          `${n.name} volta em ${monthNameInText(n.month)}`,
          `${n.name} is back in ${monthNameInText(n.month)}`,
        ),
        detail: tr(
          `Estava em ${formatMoney(n.amount_cents)}. Confira o valor deste ano`,
          `It was ${formatMoney(n.amount_cents)}. Check the new amount`,
        ),
        to: `/fixos?mes=${n.month.slice(0, 7)}`,
      };
    case 'review':
      return {
        title: tr(
          `${n.name} pode ter reajuste em ${monthNameInText(n.month)}`,
          `${n.name} may change price in ${monthNameInText(n.month)}`,
        ),
        detail: tr(
          `Está em ${formatMoney(n.amount_cents)}. Confira se mudou`,
          `It is ${formatMoney(n.amount_cents)}. Check if it changed`,
        ),
        to: `/fixos?mes=${n.month.slice(0, 7)}`,
      };
    case 'card_late':
    case 'card_due':
      return {
        title:
          n.kind === 'card_late'
            ? tr(`A fatura ${n.name} está atrasada`, `Your ${n.name} bill is late`)
            : tr(`A fatura ${n.name} vence em breve`, `Your ${n.name} bill is due soon`),
        detail: tr(
          `${formatMoney(n.amount_cents)} · ${n.kind === 'card_late' ? 'venceu' : 'vence'} em ${formatDayMonth(n.due_on)}`,
          `${formatMoney(n.amount_cents)} · ${n.kind === 'card_late' ? 'was due' : 'due'} on ${formatDayMonth(n.due_on)}`,
        ),
        to: `/cartoes?cartao=${n.ref_id}&mes=${n.month.slice(0, 7)}`,
      };
    case 'budget_over':
    case 'budget_80':
      return {
        title:
          n.kind === 'budget_over'
            ? tr(`${n.name} passou do orçamento`, `${n.name} went over budget`)
            : tr(`${n.name} já usou 80% do orçamento`, `${n.name} has used 80% of its budget`),
        detail: tr(
          `Gasto de ${formatMoney(n.amount_cents)} em ${formatMonth(n.month).toLowerCase()}`,
          `Spent ${formatMoney(n.amount_cents)} in ${formatMonth(n.month)}`,
        ),
        to: `/orcamento?mes=${n.month.slice(0, 7)}`,
      };
    case 'goal_behind':
      return {
        title: tr(`${n.name} está atrás do ritmo`, `${n.name} is behind schedule`),
        detail: tr(
          `Faltam ${formatMoney(n.amount_cents)} para a meta`,
          `${formatMoney(n.amount_cents)} to go to reach the target`,
        ),
        to: `/caixinhas/${n.ref_id}`,
      };
    case 'goal_reached':
      return {
        title: tr(`${n.name} atingiu a meta`, `${n.name} reached its target`),
        detail: tr(
          `Meta de ${formatMoney(n.amount_cents)}`,
          `Target of ${formatMoney(n.amount_cents)}`,
        ),
        to: `/caixinhas/${n.ref_id}`,
      };
    case 'warranty':
      return {
        title: tr(`A garantia de ${n.name} está acabando`, `The warranty for ${n.name} is ending`),
        detail: tr(`Vale até ${formatDate(n.due_on)}`, `Valid until ${formatDate(n.due_on)}`),
        to: `/lancamentos?mes=${n.month.slice(0, 7)}`,
      };
    case 'closing':
      return {
        title: tr(
          `O resumo de ${monthInText(n.month)} está pronto`,
          `Your ${monthInText(n.month)} summary is ready`,
        ),
        detail: tr('Veja o que mudou e feche o mês', 'See what changed and close the month'),
        to: `/fechamento?mes=${n.month.slice(0, 7)}`,
      };
  }
}
