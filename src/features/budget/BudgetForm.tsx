import { useRef, useState, type FormEvent } from 'react';
import { Alert } from '../../components/Alert';
import { Button } from '../../components/Button';
import { Field } from '../../components/Field';
import { errorMessage } from '../../lib/errors';
import { AMOUNT_PLACEHOLDER, centsToInput } from '../../lib/money';
import { amountSchema } from '../recurring/schema';
import { useSetBudget, type BudgetRow } from './api';
import { tr } from '../../lib/i18n';

/** Teto da categoria no mês (aceita 0). "Remover" só aparece quando já tem teto. */
export function BudgetForm({
  row,
  month,
  onDone,
  onRemove,
}: {
  row: BudgetRow;
  month: string;
  onDone: () => void;
  onRemove?: (() => void) | undefined;
}) {
  const [amount, setAmount] = useState(
    row.budget_cents === null ? '' : centsToInput(row.budget_cents),
  );
  const [error, setError] = useState<string>();
  const [failure, setFailure] = useState<string>();
  const sending = useRef(false);
  const setBudget = useSetBudget();

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (sending.current) return;
    const cents = amountSchema(true).safeParse(amount);
    if (!cents.success) {
      setError(cents.error.issues[0]!.message);
      return;
    }
    setError(undefined);
    setFailure(undefined);
    sending.current = true;
    try {
      await setBudget.mutateAsync({
        p_category_id: row.category_id,
        p_month: month,
        p_amount_cents: cents.data,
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
      <Field
        label={tr('Teto', 'Limit')}
        name="amount"
        inputMode="decimal"
        autoComplete="off"
        placeholder={AMOUNT_PLACEHOLDER}
        value={amount}
        onChange={(e) => setAmount(e.target.value)}
        error={error}
      />
      <div className="flex gap-2 [&>*]:flex-1">
        {onRemove && (
          <Button variant="secondary" onClick={onRemove} disabled={setBudget.isPending}>
            {tr('Remover', 'Remove')}
          </Button>
        )}
        <Button type="submit" busy={setBudget.isPending}>
          {tr('Salvar', 'Save')}
        </Button>
      </div>
    </form>
  );
}
