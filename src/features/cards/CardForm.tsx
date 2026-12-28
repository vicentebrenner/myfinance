import { useState, type FormEvent } from 'react';
import { z } from 'zod';
import { Alert } from '../../components/Alert';
import { Button } from '../../components/Button';
import { Field } from '../../components/Field';
import { useSubmit } from '../../components/useSubmit';
import { tr } from '../../lib/i18n';
import { parseForm, type FieldErrors } from '../auth/form';
import { useSaveCard, type CreditCard } from './api';

const day = z
  .string()
  .regex(/^(0?[1-9]|[12]\d|3[01])$/, tr('Digite um dia de 1 a 31.', 'Enter a day from 1 to 31.'))
  .transform(Number);

const cardSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, tr('Digite o nome do cartão.', 'Enter the card name.'))
    .max(40, tr('Use até 40 caracteres.', 'Use up to 40 characters.')),
  closing_day: day,
  due_day: day,
});

export function CardForm({
  initial,
  onDone,
}: {
  initial?: CreditCard | undefined;
  onDone: (id: string) => void;
}) {
  const [id] = useState(() => initial?.id ?? crypto.randomUUID());
  const [errors, setErrors] = useState<FieldErrors>({});
  const { failure, send } = useSubmit();
  const save = useSaveCard();

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = parseForm(cardSchema, event.currentTarget);
    setErrors(parsed.errors ?? {});
    if (parsed.errors) return;
    await send(async () => {
      await save.mutateAsync({ id, isNew: !initial, card: parsed.data });
      onDone(id);
    });
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      {failure && <Alert tone="error">{failure}</Alert>}
      <Field
        data-autofocus
        label={tr('Nome do cartão', 'Card name')}
        name="name"
        maxLength={40}
        placeholder={tr('Ex.: Nubank', 'E.g. Visa')}
        defaultValue={initial?.name}
        error={errors.name}
      />
      <div className="grid grid-cols-2 items-start gap-4">
        <Field
          label={tr('Dia em que fecha', 'Closing day')}
          name="closing_day"
          inputMode="numeric"
          maxLength={2}
          defaultValue={initial?.closing_day}
          error={errors.closing_day}
        />
        <Field
          label={tr('Dia em que vence', 'Due day')}
          name="due_day"
          inputMode="numeric"
          maxLength={2}
          defaultValue={initial?.due_day}
          error={errors.due_day}
        />
      </div>
      <p className="text-sm text-muted">
        {tr(
          'Os dois dias aparecem na fatura ou no app do banco. Não pedimos o número do cartão.',
          "Both days are on your bill or in your bank's app. We never ask for the card number.",
        )}
      </p>
      <Button type="submit" busy={save.isPending}>
        {tr('Salvar', 'Save')}
      </Button>
    </form>
  );
}
