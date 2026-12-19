import { useState, type FormEvent } from 'react';
import { Alert } from '../../components/Alert';
import { Button } from '../../components/Button';
import { MonthField } from '../../components/DateField';
import { Field } from '../../components/Field';
import { MoneyField } from '../../components/MoneyField';
import { useSubmit } from '../../components/useSubmit';
import { monthOf, todaySP } from '../../lib/dates';
import { centsToInput } from '../../lib/money';
import { parseForm, type FieldErrors } from '../auth/form';
import { useSaveGoal, type Goal } from './api';
import { goalSchema } from './schema';
import { tr } from '../../lib/i18n';

export function GoalForm({
  goal,
  name,
  onDone,
}: {
  goal?: Goal | undefined;
  /** Nome já preenchido (ideias prontas). */
  name?: string | undefined;
  onDone: () => void;
}) {
  const [id] = useState(() => goal?.id ?? crypto.randomUUID());
  const [errors, setErrors] = useState<FieldErrors>({});
  const { failure, send } = useSubmit();
  const save = useSaveGoal();

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = parseForm(goalSchema, event.currentTarget);
    setErrors(parsed.errors ?? {});
    if (!parsed.data) return;
    await send(async () => {
      await save.mutateAsync({ id, input: parsed.data, isNew: !goal });
      onDone();
    });
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      {failure && <Alert tone="error">{failure}</Alert>}
      <Field
        label={tr('Nome', 'Name')}
        name="name"
        maxLength={40}
        autoComplete="off"
        data-autofocus
        defaultValue={goal?.name ?? name}
        error={errors.name}
      />
      <MoneyField
        label={tr('Meta', 'Target')}
        name="target"
        hint={tr('Quanto você quer juntar no total.', 'How much you want to save in total.')}
        defaultValue={goal ? centsToInput(goal.target_cents) : ''}
        error={errors.target}
      />
      <MonthField
        optional
        label={tr('Prazo (opcional)', 'Deadline (optional)')}
        name="deadline"
        min={monthOf(todaySP())}
        defaultValue={goal?.deadline_month ?? ''}
        error={errors.deadline}
      />
      <Button type="submit" busy={save.isPending}>
        {tr('Salvar', 'Save')}
      </Button>
    </form>
  );
}
