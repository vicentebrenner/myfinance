import { useState, type FormEvent } from 'react';
import { Alert } from '../../components/Alert';
import { Button } from '../../components/Button';
import { MoneyField } from '../../components/MoneyField';
import { useSubmit } from '../../components/useSubmit';
import { tr } from '../../lib/i18n';
import { centsToInput } from '../../lib/money';
import { amountSchema } from '../recurring/schema';
import { useUpdateMovement, type Movement } from './api';

export function EditMovementForm({ movement, onDone }: { movement: Movement; onDone: () => void }) {
  const [error, setError] = useState<string>();
  const { failure, send } = useSubmit();
  const update = useUpdateMovement();

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = String(new FormData(event.currentTarget).get('amount') ?? '');
    const cents = amountSchema(false).safeParse(text);
    setError(cents.error?.issues[0]!.message);
    if (!cents.success) return;
    await send(async () => {
      await update.mutateAsync({ id: movement.id, amount_cents: cents.data });
      onDone();
    });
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
