import { formatDayMonth } from '../../lib/dates';
import { tr } from '../../lib/i18n';
import type { Bill } from './api';

export function billStatusText(bill: Bill): string {
  const closes = formatDayMonth(bill.closes_on);
  const due = formatDayMonth(bill.due_on);
  switch (bill.status) {
    case 'open':
      return tr(
        `Aberta: fecha em ${closes}, vence em ${due}`,
        `Open: closes ${closes}, due ${due}`,
      );
    case 'closed':
      return tr(`Fechada: vence em ${due}`, `Closed: due ${due}`);
    case 'late':
      return tr(`Atrasada: venceu em ${due}`, `Late: was due ${due}`);
    case 'paid':
      return tr(
        `Paga em ${formatDayMonth(bill.paid_on!)}`,
        `Paid on ${formatDayMonth(bill.paid_on!)}`,
      );
    case 'past':
      return tr(`Venceu em ${due}`, `Was due ${due}`);
  }
}

/** A que pede atenção: a atrasada, a fechada ou, sem elas, a aberta agora. */
export function currentBill(bills: Bill[]): Bill | undefined {
  return (
    bills.find((b) => b.status === 'late') ??
    bills.find((b) => b.status === 'closed') ??
    bills.find((b) => b.status === 'open')
  );
}
