import { formatBRL } from '../../lib/money';
import type { Transaction } from './api';
import { tr } from '../../lib/i18n';

/** Valor com sinal em texto: o tipo nunca aparece só pela cor. */
function signedAmount(t: Pick<Transaction, 'kind' | 'amount_cents'>) {
  return `${t.kind === 'expense' ? '−' : '+'}${formatBRL(t.amount_cents)}`;
}

export function TransactionRow({
  transaction: t,
  categoryName,
  afterClosing = false,
  onOpen,
}: {
  transaction: Transaction;
  categoryName: string | undefined;
  afterClosing?: boolean;
  onOpen: () => void;
}) {
  const [, month, day] = t.occurred_on.split('-');
  const label =
    t.kind === 'income' ? tr('Entrada', 'Income') : (categoryName ?? tr('Gasto', 'Expense'));
  return (
    <li>
      <button
        type="button"
        onClick={onOpen}
        className="flex min-h-14 w-full items-center justify-between gap-4 px-4 py-3 text-left hover:bg-track"
      >
        <span className="flex min-w-0 flex-col">
          <span className="truncate font-medium">{t.description ?? label}</span>
          <span className="text-sm text-muted">
            {label} · {day}/{month}
            {afterClosing && tr(' · depois do fechamento', ' · after closing')}
          </span>
        </span>
        <span
          className={`shrink-0 font-medium tabular-nums ${t.kind === 'income' ? 'text-primary' : ''}`}
        >
          {signedAmount(t)}
        </span>
      </button>
    </li>
  );
}
