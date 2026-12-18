import { useRef, useState, type FormEvent } from 'react';
import { Alert } from '../../components/Alert';
import { Button } from '../../components/Button';
import { Field } from '../../components/Field';
import { monthToMonthInput } from '../../lib/dates';
import { errorMessage } from '../../lib/errors';
import { AMOUNT_PLACEHOLDER, centsToInput } from '../../lib/money';
import { parseForm, type FieldErrors } from '../auth/form';
import { useSaveGoal, type Goal } from './api';
import { goalSchema } from './schema';
import { tr } from '../../lib/i18n';

/** Nova caixinha ou edição: nome, alvo e prazo opcional. */
export function GoalForm({ goal, onDone }: { goal?: Goal | undefined; onDone: () => void }) {
  const [id] = useState(() => goal?.id ?? crypto.randomUUID());
  const [errors, setErrors] = useState<FieldErrors>({});
  const [failure, setFailure] = useState<string>();
  const sending = useRef(false);
  const save = useSaveGoal();

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending.current) return;
    const parsed = parseForm(goalSchema, event.currentTarget);
    setErrors(parsed.errors ?? {});
    if (!parsed.data) return;
    setFailure(undefined);
    sending.current = true;
    try {
      await save.mutateAsync({ id, input: parsed.data, isNew: !goal });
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
      <Field
        label={tr('Nome', 'Name')}
        name="name"
        maxLength={40}
        autoComplete="off"
        defaultValue={goal?.name}
        error={errors.name}
      />
      <Field
        label={tr('Valor-alvo', 'Target amount')}
        name="target"
        inputMode="decimal"
        autoComplete="off"
        placeholder={AMOUNT_PLACEHOLDER}
        defaultValue={goal ? centsToInput(goal.target_cents) : ''}
        error={errors.target}
      />
      <Field
        label={tr('Prazo (opcional)', 'Deadline (optional)')}
        name="deadline"
        type="month"
        defaultValue={goal?.deadline_month ? monthToMonthInput(goal.deadline_month) : ''}
        error={errors.deadline}
      />
      <Button type="submit" busy={save.isPending}>
        {tr('Salvar', 'Save')}
      </Button>
    </form>
  );
}
