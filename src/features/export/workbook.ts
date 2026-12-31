import { tr } from '../../lib/i18n';
import type { Sheet } from '../../lib/xlsx';
import type { Everything } from './exportData';

const KIND: Record<string, string> = {
  expense: tr('Gasto', 'Expense'),
  income: tr('Entrada', 'Income'),
};
const SCHEDULE: Record<string, string> = {
  open_ended: tr('Sem fim', 'No end date'),
  fixed_term: tr('Com fim', 'With end date'),
  installment: tr('Parcelado', 'Installments'),
  weekly: tr('Por semana', 'Weekly'),
  cycle: tr('De tempos em tempos', 'Every few months'),
};
const yesNo = (value: unknown) => (value ? tr('sim', 'yes') : tr('não', 'no'));

const date = (header: string) => ({ header, width: 12, type: 'date' as const });
const money = (header: string) => ({ header, width: 14, type: 'money' as const });
const number = (header: string) => ({ header, width: 12, type: 'number' as const });
const text = (header: string, width: number) => ({ header, width });

export function toSheets(all: Everything): Sheet[] {
  const category = new Map(all.categories.map((c) => [c.id, c.name]));
  const card = new Map(all.cards.map((c) => [c.id, c.name]));
  const goal = new Map(all.savings_goals.map((g) => [g.id, g.name]));
  // As versões vêm em ordem de mês: fica o valor mais recente.
  const amount = new Map(all.recurring_amounts.map((a) => [a.item_id, a]));
  const name = (id: string | null) => (id ? (category.get(id) ?? '') : null);

  return [
    {
      name: tr('Lançamentos', 'Transactions'),
      columns: [
        date(tr('Data', 'Date')),
        text(tr('Tipo', 'Type'), 11),
        text(tr('Categoria', 'Category'), 22),
        text(tr('Descrição', 'Description'), 40),
        money(tr('Valor', 'Amount')),
        date(tr('Garantia até', 'Warranty until')),
        text(tr('Cartão', 'Card'), 16),
      ],
      rows: all.transactions.map((t) => [
        t.occurred_on,
        KIND[t.kind]!,
        name(t.category_id),
        t.description,
        t.amount_cents,
        t.warranty_until,
        t.card_id ? (card.get(t.card_id) ?? '') : null,
      ]),
    },
    {
      name: tr('Fixos e renda', 'Fixed and income'),
      columns: [
        text(tr('Nome', 'Name'), 30),
        text(tr('Tipo', 'Type'), 11),
        text(tr('Forma', 'Schedule'), 15),
        text(tr('Categoria', 'Category'), 22),
        number(tr('Dia', 'Day')),
        money(tr('Valor', 'Amount')),
        date(tr('Início', 'Start')),
        date(tr('Fim', 'End')),
        number(tr('Parcelas', 'Installments')),
        number(tr('A cada (meses)', 'Every (months)')),
        number(tr('A cada (semanas)', 'Every (weeks)')),
      ],
      rows: all.recurring_items.map((i) => [
        i.name,
        KIND[i.kind]!,
        SCHEDULE[i.schedule]!,
        name(i.category_id),
        i.due_day,
        amount.get(i.id)?.amount_cents ?? null,
        i.start_month,
        i.end_month,
        i.installments_total ?? amount.get(i.id)?.installments ?? null,
        i.every_months,
        i.every_weeks,
      ]),
    },
    {
      name: tr('Orçamento', 'Budget'),
      columns: [
        date(tr('Mês', 'Month')),
        text(tr('Categoria', 'Category'), 22),
        money(tr('Limite', 'Limit')),
      ],
      rows: all.budgets.map((b) => [b.month, name(b.category_id), b.amount_cents]),
    },
    {
      name: tr('Caixinhas', 'Goals'),
      columns: [
        text(tr('Nome', 'Name'), 30),
        money(tr('Meta', 'Target')),
        date(tr('Prazo', 'Deadline')),
        text(tr('Encerrada', 'Closed'), 12),
      ],
      rows: all.savings_goals.map((g) => [
        g.name,
        g.target_cents,
        g.deadline_month,
        yesNo(g.archived_at),
      ]),
    },
    {
      name: tr('Guardado e resgatado', 'Goal movements'),
      columns: [
        date(tr('Data', 'Date')),
        text(tr('Caixinha', 'Goal'), 30),
        text(tr('Tipo', 'Type'), 12),
        money(tr('Valor', 'Amount')),
      ],
      rows: all.savings_movements.map((m) => [
        m.occurred_on,
        goal.get(m.goal_id) ?? '',
        m.kind === 'deposit' ? tr('Guardado', 'Saved') : tr('Resgatado', 'Withdrawn'),
        m.amount_cents,
      ]),
    },
    {
      name: tr('Fechamentos', 'Closings'),
      columns: [
        date(tr('Mês', 'Month')),
        text(tr('Situação', 'Status'), 14),
        date(tr('Fechado em', 'Closed on')),
      ],
      rows: all.month_closings.map((c) => [
        c.month,
        c.status === 'closed' ? tr('Fechado', 'Closed') : tr('Reaberto', 'Reopened'),
        c.closed_at.slice(0, 10),
      ]),
    },
    {
      name: tr('Categorias', 'Categories'),
      columns: [text(tr('Nome', 'Name'), 24), text(tr('Arquivada', 'Archived'), 12)],
      rows: all.categories.map((c) => [c.name, yesNo(c.archived_at)]),
    },
  ];
}
