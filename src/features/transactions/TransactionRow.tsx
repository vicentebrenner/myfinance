import { formatDate, formatDayMonth, todaySP } from '../../lib/dates';
import { tr } from '../../lib/i18n';
import { formatMoney } from '../../lib/money';
import type { Category } from '../categories/api';
import { CategoryBadge } from '../categories/CategoryBadge';
import type { Transaction } from './api';

/** Valor com sinal em texto: o tipo nunca aparece só pela cor. */
function signedAmount(t: Pick<Transaction, 'kind' | 'amount_cents'>) {
  return `${t.kind === 'expense' ? '−' : '+'}${formatMoney(t.amount_cents)}`;
}

export function TransactionRow({
  transaction: t,
  category,
  card,
  showDate = false,
  afterClosing = false,
  onOpen,
}: {
  transaction: Transaction;
  category: Category | undefined;
  /** Nome do cartão, se foi pago com um. */
  card?: string | undefined;
  /** Fora dos grupos por dia (ordem por valor), a linha diz a data. */
  showDate?: boolean;
  afterClosing?: boolean;
  onOpen: () => void;
}) {
  const income = t.kind === 'income';
  const label = income ? tr('Entrada', 'Income') : (category?.name ?? tr('Gasto', 'Expense'));
  return (
    <li>
      <button
        type="button"
        onClick={onOpen}
        className="flex min-h-16 w-full items-center gap-3 px-4 py-2.5 text-left hover:bg-fill/60"
      >
        <CategoryBadge
          color={income ? 'green' : category?.color}
          icon={income ? 'wallet' : category?.icon}
        />
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate font-medium">{t.description ?? label}</span>
          <span className="text-sm text-muted">
            {label}
            {card && ` · ${card}`}
            {showDate && ` · ${formatDayMonth(t.occurred_on)}`}
            {t.warranty_until &&
              t.warranty_until >= todaySP() &&
              tr(
                ` · garantia até ${formatDate(t.warranty_until)}`,
                ` · warranty until ${formatDate(t.warranty_until)}`,
              )}
            {afterClosing && tr(' · depois do fechamento', ' · after closing')}
          </span>
        </span>
        <span className={`shrink-0 font-semibold tabular-nums ${income ? 'text-primary' : ''}`}>
          {signedAmount(t)}
        </span>
      </button>
    </li>
  );
}
