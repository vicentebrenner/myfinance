import { formatDayMonth, formatMonth } from '../../lib/dates';
import { formatBRL } from '../../lib/money';

interface Base {
  key: string;
}
export type Notification = Base &
  (
    | {
        kind: 'late' | 'due';
        ref_id: string;
        month: string;
        name: string;
        amount_cents: number;
        due_on: string;
      }
    | {
        kind: 'budget_80' | 'budget_over' | 'goal_behind';
        ref_id: string;
        month: string;
        name: string;
        amount_cents: number;
      }
    | { kind: 'goal_reached'; ref_id: string; name: string; amount_cents: number }
    | { kind: 'closing'; month: string }
  );

/** Texto do alerta e a tela que resolve. */
export function notificationText(n: Notification): { title: string; detail: string; to: string } {
  switch (n.kind) {
    case 'late':
    case 'due':
      return {
        title: n.kind === 'late' ? `${n.name} está atrasado` : `${n.name} vence em breve`,
        detail: `${formatBRL(n.amount_cents)} · ${n.kind === 'late' ? 'venceu' : 'vence'} em ${formatDayMonth(n.due_on)}`,
        to: `/fixos?mes=${n.month.slice(0, 7)}`,
      };
    case 'budget_over':
    case 'budget_80':
      return {
        title:
          n.kind === 'budget_over'
            ? `${n.name} passou do orçamento`
            : `${n.name} já usou 80% do orçamento`,
        detail: `Gasto de ${formatBRL(n.amount_cents)} em ${formatMonth(n.month).toLowerCase()}`,
        to: `/orcamento?mes=${n.month.slice(0, 7)}`,
      };
    case 'goal_behind':
      return {
        title: `${n.name} está atrás do ritmo`,
        detail: `Faltam ${formatBRL(n.amount_cents)} para o alvo`,
        to: `/caixinhas/${n.ref_id}`,
      };
    case 'goal_reached':
      return {
        title: `${n.name} atingiu o alvo`,
        detail: `Alvo de ${formatBRL(n.amount_cents)}`,
        to: `/caixinhas/${n.ref_id}`,
      };
    case 'closing':
      return {
        title: `${formatMonth(n.month)} ainda não foi fechado`,
        detail: 'Confira os gastos e feche o mês',
        to: `/fechamento?mes=${n.month.slice(0, 7)}`,
      };
  }
}
