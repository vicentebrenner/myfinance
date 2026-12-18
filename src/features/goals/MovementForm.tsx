import { useRef, useState, type FormEvent } from 'react';
import { Alert } from '../../components/Alert';
import { Button } from '../../components/Button';
import { Field } from '../../components/Field';
import { todaySP } from '../../lib/dates';
import { errorMessage } from '../../lib/errors';
import { formatBRL } from '../../lib/money';
import { parseForm, type FieldErrors } from '../auth/form';
import { useMoveGoal, type Goal, type Movement } from './api';
import { movementSchema } from './schema';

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
  const [failure, setFailure] = useState<string>();
  const sending = useRef(false);
  const move = useMoveGoal();

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending.current) return;
    const parsed = parseForm(movementSchema, event.currentTarget);
    setErrors(parsed.errors ?? {});
    if (!parsed.data) return;
    setFailure(undefined);
    sending.current = true;
    try {
      await move.mutateAsync({
        id,
        goal_id: goal.id,
        kind,
        amount_cents: parsed.data.amount,
        occurred_on: parsed.data.occurred_on,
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
      <p className="text-sm text-muted">
        {goal.name} · saldo {formatBRL(goal.balance_cents)}
      </p>
      <Field
        label="Valor"
        name="amount"
        inputMode="decimal"
        autoComplete="off"
        placeholder="0,00"
        error={errors.amount}
      />
      <Field
        label="Data"
        name="occurred_on"
        type="date"
        defaultValue={todaySP()}
        error={errors.occurred_on}
      />
      <Button type="submit" busy={move.isPending}>
        {kind === 'deposit' ? 'Guardar' : 'Resgatar'}
      </Button>
    </form>
  );
}
