import { Button } from '../../components/Button';
import { formatDayMonth } from '../../lib/dates';
import { formatBRL } from '../../lib/money';
import type { RecurringStatusRow } from './api';
import { tr } from '../../lib/i18n';

const STATUS: Record<string, string> = {
  pending: tr('Pendente', 'Pending'),
  late: tr('Atrasado', 'Late'),
};

/** Estado sempre em texto: "Pago em 05/01", "Pendente" ou "Atrasado". */
function statusText(row: RecurringStatusRow) {
  if (row.status === 'paid')
    return tr(`Pago em ${formatDayMonth(row.paid_on)}`, `Paid on ${formatDayMonth(row.paid_on)}`);
  return STATUS[row.status] ?? '';
}

function details(row: RecurringStatusRow, month: string) {
  const parts = [
    row.due_day ? tr(`dia ${row.due_day}`, `day ${row.due_day}`) : tr('fim do mês', 'end of month'),
  ];
  if (row.schedule === 'installment') {
    parts.push(
      tr(
        `parcela ${row.installment_number} de ${row.installments_total}`,
        `installment ${row.installment_number} of ${row.installments_total}`,
      ),
    );
    // Encerrado antes da última parcela: o mês do fim mostra a quitação.
    if (row.end_month === month && row.installment_number < row.installments_total)
      parts.push(tr('quitado antecipadamente', 'paid off early'));
  }
  return parts.join(' · ');
}

export function RecurringRow({
  row,
  month,
  onOpen,
  onPay,
  onUnmark,
}: {
  row: RecurringStatusRow;
  month: string;
  onOpen: () => void;
  onPay: () => void;
  onUnmark: () => void;
}) {
  return (
    <li className="flex flex-wrap items-center justify-between gap-2 p-4">
      <div>
        <button
          type="button"
          onClick={onOpen}
          className="min-h-11 text-left font-medium underline-offset-2 hover:underline"
        >
          {row.name}
        </button>
        <p className="text-sm text-muted">{details(row, month)}</p>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <div className="text-right">
          <p className="font-medium">{formatBRL(row.amount_cents)}</p>
          {row.kind === 'expense' && <p className="text-sm">{statusText(row)}</p>}
        </div>
        {row.kind === 'expense' &&
          (row.status === 'paid' ? (
            <Button variant="secondary" onClick={onUnmark}>
              {tr('Desmarcar', 'Unmark')}
              <span className="sr-only"> {row.name}</span>
            </Button>
          ) : (
            <Button variant="secondary" onClick={onPay}>
              {tr('Marcar como pago', 'Mark as paid')}
              <span className="sr-only"> {row.name}</span>
            </Button>
          ))}
      </div>
    </li>
  );
}
