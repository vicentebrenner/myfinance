import { useRef, useState, type FormEvent } from 'react';
import { Alert } from '../../components/Alert';
import { Button } from '../../components/Button';
import { MoneyField } from '../../components/MoneyField';
import { errorMessage } from '../../lib/errors';
import { tr } from '../../lib/i18n';
import { centsToInput } from '../../lib/money';
import { amountSchema } from '../recurring/schema';
import { useUpdateMovement, type Movement } from './api';

/** Corrige o valor de algo já guardado ou resgatado. */
export function EditMovementForm({ movement, onDone }: { movement: Movement; onDone: () => void }) {
  const [error, setError] = useState<string>();
  const [failure, setFailure] = useState<string>();
  const sending = useRef(false);
  const update = useUpdateMovement();

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending.current) return;
    const text = String(new FormData(event.currentTarget).get('amount') ?? '');
    const cents = amountSchema(false).safeParse(text);
    setError(cents.error?.issues[0]!.message);
    if (!cents.success) return;
    setFailure(undefined);
    sending.current = true;
    try {
      await update.mutateAsync({ id: movement.id, amount_cents: cents.data });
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
      <MoneyField
        data-autofocus
        label={tr('Valor certo', 'Correct amount')}
        name="amount"
        defaultValue={centsToInput(movement.amount_cents)}
        error={error}
      />
      <Button type="submit" busy={update.isPending}>
        {tr('Salvar', 'Save')}
      </Button>
    </form>
  );
}
