import { Icon } from '../../components/Icon';
import { formatDayMonth, formatWeekday, todaySP } from '../../lib/dates';
import { tr } from '../../lib/i18n';
import { formatMoney } from '../../lib/money';
import type { Category } from '../categories/api';
import { CategoryBadge } from '../categories/CategoryBadge';
import type { RecurringStatusRow } from './api';

/** Estado sempre em texto, nunca só pela cor. */
function statusText(row: RecurringStatusRow) {
  if (row.status === 'late') return tr('Atrasado', 'Late');
  // O banco não marca renda como atrasada; aqui só se diz que o dia passou.
  if (row.status !== 'paid' && row.kind === 'income' && row.due_on < todaySP()) {
    const day = formatDayMonth(row.due_on);
    return tr(`Era para ${day}`, `Was due ${day}`);
  }
  if (row.status !== 'paid') return tr('Pendente', 'Pending');
  const day = formatDayMonth(row.paid_on);
  return row.kind === 'income'
    ? tr(`Recebido em ${day}`, `Received on ${day}`)
    : tr(`Pago em ${day}`, `Paid on ${day}`);
}

function details(row: RecurringStatusRow, month: string) {
  if (row.schedule === 'weekly') {
    const day = formatWeekday(row.first_day);
    const every =
      row.every_weeks === 1
        ? tr(`toda ${day}`, `every ${day}`)
        : tr(`${day}, a cada 2 semanas`, `${day}, every 2 weeks`);
    // Com o total do mês mudado à mão, a conta não fecha.
    return row.amount_cents === row.times * row.each_cents
      ? `${every} · ${row.times} × ${formatMoney(row.each_cents)}`
      : every;
  }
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
  if (row.schedule === 'cycle') {
    const { installment_number: n, installments_total: total } = row;
    if (total > 1) parts.push(tr(`parcela ${n} de ${total}`, `installment ${n} of ${total}`));
    if (row.estimated && row.status !== 'paid')
      parts.push(tr('valor do ano passado', "last year's amount"));
    else if (row.every_months === 12) parts.push(tr('todo ano', 'every year'));
    else parts.push(tr(`a cada ${row.every_months} meses`, `every ${row.every_months} months`));
  }
  return parts.join(' · ');
}

/** Bolinha de check à esquerda (marca e desmarca); tocar no resto da linha abre a edição. */
export function RecurringRow({
  row,
  month,
  category,
  busy,
  onOpen,
  onToggle,
}: {
  row: RecurringStatusRow;
  month: string;
  category: Category | undefined;
  busy: boolean;
  onOpen: () => void;
  onToggle: () => void;
}) {
  const income = row.kind === 'income';
  const paid = row.status === 'paid';
  return (
    <li className="flex items-center hover:bg-fill/60">
      <button
        type="button"
        role="checkbox"
        aria-checked={paid}
        aria-label={
          income
            ? tr(`Recebido: ${row.name}`, `Received: ${row.name}`)
            : tr(`Pago: ${row.name}`, `Paid: ${row.name}`)
        }
        title={income ? tr('Recebido', 'Received') : tr('Pago', 'Paid')}
        disabled={busy}
        onClick={onToggle}
        className="group flex size-14 shrink-0 items-center justify-center"
      >
        <span
          className={`flex size-7 items-center justify-center rounded-full border-2 transition ${paid ? 'border-primary-btn bg-primary-btn text-on-primary' : 'border-muted/60 text-transparent group-hover:border-primary group-hover:text-primary'}`}
        >
          <Icon name="check" className="size-4.5" />
        </span>
      </button>
      <button
        type="button"
        onClick={onOpen}
        className="flex min-h-17 min-w-0 flex-1 items-center gap-3 py-2.5 pr-4 text-left"
      >
        <CategoryBadge
          color={income ? 'green' : category?.color}
          icon={income ? 'wallet' : category?.icon}
        />
        <span className="min-w-0 flex-1">
          <span className="block truncate font-medium">{row.name}</span>
          <span className="block text-sm text-muted">{details(row, month)}</span>
        </span>
        <span className="shrink-0 text-right">
          <span className="block font-semibold tabular-nums">{formatMoney(row.amount_cents)}</span>
          <span
            className={`block text-sm ${row.status === 'late' ? 'font-semibold text-danger' : paid ? 'text-primary' : 'text-muted'}`}
          >
            {statusText(row)}
          </span>
        </span>
      </button>
    </li>
  );
}
