import { useState, type FormEvent } from 'react';
import { Alert } from '../../components/Alert';
import { Button } from '../../components/Button';
import { DateField } from '../../components/DateField';
import { MoneyField } from '../../components/MoneyField';
import { useSubmit } from '../../components/useSubmit';
import { earliestDate, todaySP } from '../../lib/dates';
import { formatMoney } from '../../lib/money';
import { parseForm, type FieldErrors } from '../auth/form';
import { useMoveGoal, type Goal, type Movement } from './api';
import { movementSchema } from './schema';
import { tr } from '../../lib/i18n';

/** Guardar ou resgatar. O id fica fixo enquanto o formulário está aberto: tentar de novo não duplica. */
export function MovementForm({
  goal,
  kind,
  onDone,
}: {
  goal: Goal;
  kind: Movement['kind'];
  onDone: () => void;
}) {
  const [id] = useState(() => crypto.randomUUID());
  const [errors, setErrors] = useState<FieldErrors>({});
  const { failure, send } = useSubmit();
  const move = useMoveGoal();

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = parseForm(movementSchema, event.currentTarget);
    setErrors(parsed.errors ?? {});
    if (!parsed.data) return;
    await send(async () => {
      await move.mutateAsync({
        id,
        goal_id: goal.id,
        kind,
        amount_cents: parsed.data.amount,
        occurred_on: parsed.data.occurred_on,
      });
      onDone();
    });
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      {failure && <Alert tone="error">{failure}</Alert>}
      <p className="text-sm text-muted">
        {tr(
          `${goal.name} · saldo ${formatMoney(goal.balance_cents)}`,
          `${goal.name} · balance ${formatMoney(goal.balance_cents)}`,
        )}
      </p>
      <MoneyField
        data-autofocus
        label={tr('Valor', 'Amount')}
        name="amount"
        error={errors.amount}
      />
      <DateField
        label={tr('Data', 'Date')}
        name="occurred_on"
        min={earliestDate()}
        defaultValue={todaySP()}
        error={errors.occurred_on}
      />
      <Button type="submit" busy={move.isPending}>
        {kind === 'deposit' ? tr('Guardar', 'Save') : tr('Resgatar', 'Withdraw')}
      </Button>
    </form>
  );
}
