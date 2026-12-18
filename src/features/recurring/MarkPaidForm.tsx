import { useRef, useState, type FormEvent } from 'react';
import { Alert } from '../../components/Alert';
import { Button } from '../../components/Button';
import { DateField } from '../../components/DateField';
import { MoneyField } from '../../components/MoneyField';
import { todaySP } from '../../lib/dates';
import { errorMessage } from '../../lib/errors';
import { centsToInput } from '../../lib/money';
import { useMarkPaid, type RecurringStatusRow } from './api';
import { amountSchema, sameAmount } from './schema';
import { tr } from '../../lib/i18n';

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Data do pagamento e valor pago. Um valor diferente vira o valor do mês ("só este mês"). */
export function MarkPaidForm({
  row,
  month,
  onDone,
}: {
  row: RecurringStatusRow;
  month: string;
  onDone: () => void;
}) {
  const income = row.kind === 'income';
  const planned = centsToInput(row.amount_cents);
  const [amount, setAmount] = useState(planned);
  const [paidOn, setPaidOn] = useState(row.paid_on ?? todaySP());
  const [errors, setErrors] = useState<{ amount?: string; paid_on?: string }>({});
  const [failure, setFailure] = useState<string>();
  const sending = useRef(false);
  const markPaid = useMarkPaid();
  const changed = !sameAmount(amount, row.amount_cents);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (sending.current) return;
    // Aceita 0: um mês de férias (R$ 0) também pode ser marcado como pago.
    const cents = amountSchema(true).safeParse(amount);
    const dateOk = ISO_DATE.test(paidOn);
    if (!cents.success || !dateOk) {
      setErrors({
        amount: cents.success ? undefined : cents.error.issues[0]!.message,
        paid_on: dateOk ? undefined : tr('Data inválida.', 'Invalid date.'),
      });
      return;
    }
    setErrors({});
    setFailure(undefined);
    sending.current = true;
    try {
      await markPaid.mutateAsync({
        p_item: row.id,
        p_month: month,
        p_paid_on: paidOn,
        ...(cents.data !== row.amount_cents && { p_amount_cents: cents.data }),
      });
      onDone();
    } catch (e) {
      setFailure(errorMessage(e));
    } finally {
      sending.current = false;
    }
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      {failure && <Alert tone="error">{failure}</Alert>}
      <p className="font-medium">{row.name}</p>
      <DateField
        label={income ? tr('Data', 'Date') : tr('Data do pagamento', 'Payment date')}
        name="paid_on"
        value={paidOn}
        onChange={setPaidOn}
        error={errors.paid_on}
      />
      <MoneyField
        label={income ? tr('Valor recebido', 'Amount received') : tr('Valor pago', 'Amount paid')}
        name="amount"
        value={amount}
        onChange={(e) => setAmount(e.target.value)}
        error={errors.amount}
      />
      {changed && (
        <p className="text-sm text-muted">
          {tr('Vira o valor deste mês.', "Becomes this month's amount.")}
        </p>
      )}
      <Button type="submit" busy={markPaid.isPending}>
        {tr('Confirmar', 'Confirm')}
      </Button>
    </form>
  );
}
