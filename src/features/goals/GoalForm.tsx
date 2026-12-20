import { useState, type FormEvent } from 'react';
import { Alert } from '../../components/Alert';
import { Button } from '../../components/Button';
import { MonthField } from '../../components/DateField';
import { Field } from '../../components/Field';
import { MoneyField } from '../../components/MoneyField';
import { useSubmit } from '../../components/useSubmit';
import { monthOf, todaySP } from '../../lib/dates';
import { centsToInput, parseMoney } from '../../lib/money';
import { parseForm, type FieldErrors } from '../auth/form';
import { useSaveGoal, type Goal } from './api';
import { planText } from './goalText';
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
  const [target, setTarget] = useState(goal?.target_cents ?? null);
  const [deadline, setDeadline] = useState(goal?.deadline_month ?? '');
  const plan = planText(target, deadline, goal?.balance_cents ?? 0, !!goal?.saved_this_month);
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
        onChange={(e) => setTarget(parseMoney(e.target.value))}
        error={errors.target}
      />
      <MonthField
        optional
        label={tr('Prazo (opcional)', 'Deadline (optional)')}
        name="deadline"
        min={monthOf(todaySP())}
        value={deadline}
        onChange={setDeadline}
        error={errors.deadline}
      />
      <p
        role="status"
        className={
          plan ? 'rounded-2xl bg-primary-soft px-4 py-3 font-medium text-primary' : 'sr-only'
        }
      >
        {plan}
      </p>
      <Button type="submit" busy={save.isPending}>
        {tr('Salvar', 'Save')}
      </Button>
    </form>
  );
}
