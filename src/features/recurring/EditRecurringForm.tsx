import { useId, useRef, useState, type FormEvent } from 'react';
import { Alert } from '../../components/Alert';
import { Button } from '../../components/Button';
import { chip } from '../../components/chip';
import { Field } from '../../components/Field';
import { MoneyField } from '../../components/MoneyField';
import { NumberField } from '../../components/NumberField';
import { errorMessage } from '../../lib/errors';
import { centsToInput } from '../../lib/money';
import { useUpdateRecurring, type AmountScope, type RecurringStatusRow } from './api';
import { CategoryChoice } from './CategoryChoice';
import { amountSchema, sameAmount } from './schema';
import { tr } from '../../lib/i18n';

const SCOPES: { value: AmountScope; label: string }[] = [
  { value: 'this_month', label: tr('Só este mês', 'This month only') },
  { value: 'from_now', label: tr('Daqui pra frente', 'From now on') },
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
    if (name.length < 1 || name.length > 60)
      next.name = tr('Use de 1 a 60 caracteres.', 'Use 1 to 60 characters.');
    if (dueText && !(/^\d{1,2}$/.test(dueText) && +dueText >= 1 && +dueText <= 31))
      next.due_day = tr('Use um dia de 1 a 31.', 'Use a day from 1 to 31.');
    if (row.kind === 'expense' && !category)
      next.category_id = tr('Escolha uma categoria.', 'Choose a category.');
    if (amountChanged && !scope)
      next.scope = tr('Escolha quando vale o novo valor.', 'Choose when the new amount applies.');
    if (amountChanged && !cents.success) next.amount = cents.error!.issues[0]!.message;
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    setFailure(undefined);
    sending.current = true;
    try {
      await update.mutateAsync({
        p_item: row.id,
        p_name: name,
        p_category_id: category,
        p_due_day: dueText ? Number(dueText) : null,
        ...(amountChanged && { p_month: month, p_amount_cents: cents.data!, p_scope: scope! }),
      });
      onDone();
    } catch (e) {
      setFailure(errorMessage(e));
    } finally {
      sending.current = false;
    }
  }

  const busy = update.isPending;

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      {failure && <Alert tone="error">{failure}</Alert>}
      <Field
        label={tr('Nome', 'Name')}
        name="name"
        maxLength={60}
        autoComplete="off"
        defaultValue={row.name}
        error={errors.name}
      />
      <MoneyField
        label={tr('Valor', 'Amount')}
        name="amount"
        value={amount}
        onChange={(e) => setAmount(e.target.value)}
        error={errors.amount}
      />
      {amountChanged && (
        <fieldset
          className="flex flex-col gap-2"
          aria-describedby={errors.scope ? `${id}-scope-error` : undefined}
        >
          <legend className="mb-1 text-sm font-medium">
            {tr('Mudar o valor', 'Change the amount')}
          </legend>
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
          <CategoryChoice current={row.category_id} error={errors.category_id} />
          <p className="-mt-2 text-sm text-muted">
            {tr(
              'Mudar a categoria muda todos os meses, inclusive os passados.',
              'Changing the category changes every month, including past ones.',
            )}
          </p>
        </>
      )}
      <NumberField
        label={
          row.kind === 'income'
            ? tr('Dia em que cai (opcional)', 'Day it comes in (optional)')
            : tr('Dia de vencimento (opcional)', 'Due day (optional)')
        }
        name="due_day"
        defaultValue={row.due_day ?? ''}
        error={errors.due_day}
      />
      <div className="flex flex-wrap gap-2 [&>*]:flex-1">
        <Button variant="secondary" onClick={onEnd} disabled={busy}>
          {tr('Encerrar', 'End')}
        </Button>
        <Button variant="danger" onClick={onDelete} disabled={busy}>
          {tr('Apagar', 'Delete')}
        </Button>
        <Button type="submit" busy={busy}>
          {tr('Salvar', 'Save')}
        </Button>
      </div>
    </form>
  );
}
