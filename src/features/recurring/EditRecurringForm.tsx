import { useId, useRef, useState, type FormEvent } from 'react';
import { Alert } from '../../components/Alert';
import { Button } from '../../components/Button';
import { chip } from '../../components/chip';
import { Field } from '../../components/Field';
import { errorMessage } from '../../lib/errors';
import { centsToInput } from '../../lib/money';
import {
  useSetRecurringAmount,
  useUpdateRecurring,
  type AmountScope,
  type RecurringStatusRow,
} from './api';
import { CategoryChoice } from './CategoryChoice';
import { amountSchema, sameAmount } from './schema';

const SCOPES: { value: AmountScope; label: string }[] = [
  { value: 'this_month', label: 'Só este mês' },
  { value: 'from_now', label: 'Daqui pra frente' },
];

type Errors = Partial<Record<'name' | 'amount' | 'due_day' | 'category_id' | 'scope', string>>;

/**
 * Edição. Nome, categoria e dia valem para todos os meses; o valor pergunta
 * "Só este mês" ou "Daqui pra frente" a partir do mês da tela.
 */
export function EditRecurringForm({
  row,
  month,
  onDone,
  onEnd,
  onDelete,
}: {
  row: RecurringStatusRow;
  month: string;
  onDone: () => void;
  onEnd: () => void;
  onDelete: () => void;
}) {
  const id = useId();
  const sending = useRef(false);
  const [amount, setAmount] = useState(centsToInput(row.amount_cents));
  const [scope, setScope] = useState<AmountScope>();
  const [errors, setErrors] = useState<Errors>({});
  const [failure, setFailure] = useState<string>();
  const update = useUpdateRecurring();
  const setAmountOf = useSetRecurringAmount();
  const amountChanged = !sameAmount(amount, row.amount_cents);
  // Parcelado tem uma versão só: mudar o valor vale só para o mês.
  const scopes = row.schedule === 'installment' ? SCOPES.slice(0, 1) : SCOPES;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending.current) return;
    const form = new FormData(event.currentTarget);
    const name = String(form.get('name') ?? '').trim();
    const dueText = String(form.get('due_day') ?? '').trim();
    const category = row.kind === 'expense' ? String(form.get('category_id') ?? '') : null;
    const cents = amountSchema(scope === 'this_month').safeParse(amount);
    const next: Errors = {};
    if (name.length < 1 || name.length > 60) next.name = 'Use de 1 a 60 caracteres.';
    if (dueText && !(/^\d{1,2}$/.test(dueText) && +dueText >= 1 && +dueText <= 31))
      next.due_day = 'Use um dia de 1 a 31.';
    if (row.kind === 'expense' && !category) next.category_id = 'Escolha uma categoria.';
    if (amountChanged && !scope) next.scope = 'Escolha quando vale o novo valor.';
    if (amountChanged && !cents.success) next.amount = cents.error!.issues[0]!.message;
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    setFailure(undefined);
    sending.current = true;
    try {
      await update.mutateAsync({
        id: row.id,
        name,
        category_id: category,
        due_day: dueText ? Number(dueText) : null,
      });
      if (amountChanged)
        await setAmountOf.mutateAsync({
          p_item: row.id,
          p_month: month,
          p_amount_cents: cents.data!,
          p_scope: scope!,
        });
      onDone();
    } catch (e) {
      setFailure(errorMessage(e));
    } finally {
      sending.current = false;
    }
  }

  const busy = update.isPending || setAmountOf.isPending;

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      {failure && <Alert tone="error">{failure}</Alert>}
      <Field
        label="Nome"
        name="name"
        maxLength={60}
        autoComplete="off"
        defaultValue={row.name}
        error={errors.name}
      />
      <Field
        label="Valor"
        name="amount"
        inputMode="decimal"
        autoComplete="off"
        value={amount}
        onChange={(e) => setAmount(e.target.value)}
        error={errors.amount}
      />
      {amountChanged && (
        <fieldset
          className="flex flex-col gap-2"
          aria-describedby={errors.scope ? `${id}-scope-error` : undefined}
        >
          <legend className="mb-1 text-sm font-medium">Mudar o valor</legend>
          <div className="flex flex-wrap gap-2">
            {scopes.map((s) => (
              <label key={s.value} className={chip}>
                <input
                  type="radio"
                  name="scope"
                  value={s.value}
                  checked={scope === s.value}
                  onChange={() => setScope(s.value)}
                  className="sr-only"
                />
                {s.label}
              </label>
            ))}
          </div>
          {errors.scope && (
            <p id={`${id}-scope-error`} className="text-sm text-danger">
              {errors.scope}
            </p>
          )}
        </fieldset>
      )}
      {row.kind === 'expense' && (
        <>
          <CategoryChoice idPrefix={id} current={row.category_id} error={errors.category_id} />
          <p className="-mt-2 text-sm text-muted">
            Mudar a categoria muda todos os meses, inclusive os passados.
          </p>
        </>
      )}
      <Field
        label="Dia de vencimento (opcional)"
        name="due_day"
        inputMode="numeric"
        autoComplete="off"
        defaultValue={row.due_day ?? ''}
        error={errors.due_day}
      />
      <div className="flex flex-wrap gap-2 [&>*]:flex-1">
        <Button variant="secondary" onClick={onEnd} disabled={busy}>
          Encerrar
        </Button>
        <Button variant="danger" onClick={onDelete} disabled={busy}>
          Apagar
        </Button>
        <Button type="submit" busy={busy}>
          Salvar
        </Button>
      </div>
    </form>
  );
}
