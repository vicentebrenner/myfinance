import { useId, useState, type FormEvent } from 'react';
import { Alert } from '../../components/Alert';
import { Button } from '../../components/Button';
import { chip } from '../../components/chip';
import { Field } from '../../components/Field';
import { MoneyField } from '../../components/MoneyField';
import { NumberField } from '../../components/NumberField';
import { useSubmit } from '../../components/useSubmit';
import { centsToInput, formatMoney } from '../../lib/money';
import { useUpdateRecurring, type AmountScope, type RecurringStatusRow } from './api';
import { CategoryChoice } from './CategoryChoice';
import { ReviewMonth } from './ReviewMonth';
import { amountSchema, sameAmount, yearlyTimes } from './schema';
import { tr } from '../../lib/i18n';

const SCOPES: { value: AmountScope; label: string }[] = [
  { value: 'this_month', label: tr('Só este mês', 'This month only') },
  { value: 'from_now', label: tr('Daqui pra frente', 'From now on') },
];

type Errors = Partial<
  Record<'name' | 'amount' | 'due_day' | 'category_id' | 'scope' | 'installments', string>
>;

/** Nome, categoria e dia valem para todos os meses; o valor pergunta a partir de quando. */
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
  const weekly = row.schedule === 'weekly';
  // Por semana se edita o valor de cada vez, não o total do mês.
  const planned = weekly ? row.each_cents : row.amount_cents;
  const [amount, setAmount] = useState(centsToInput(planned));
  const [scope, setScope] = useState<AmountScope>();
  const [errors, setErrors] = useState<Errors>({});
  const { failure, send } = useSubmit();
  const update = useUpdateRecurring();
  const yearly = row.every_months === 12;
  const year = row.cycle_start?.slice(0, 4);
  // Salvar o ano novo confirma o valor, mesmo sem mudar.
  const confirming = row.estimated;
  const amountChanged = !sameAmount(amount, planned);
  const reviewable =
    row.kind === 'expense' && (row.schedule === 'open_ended' || row.schedule === 'fixed_term');
  // Parcelado tem uma versão só: mudar o valor vale só para o mês.
  const scopes = row.schedule === 'installment' ? SCOPES.slice(0, 1) : SCOPES;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const name = String(form.get('name') ?? '').trim();
    const dueText = String(form.get('due_day') ?? '').trim();
    const category = row.kind === 'expense' ? String(form.get('category_id') ?? '') : null;
    const times = yearly ? yearlyTimes.safeParse(form.get('installments')) : undefined;
    const cents = amountSchema(!confirming && scope === 'this_month').safeParse(amount);
    const review = Number(form.get('review_month') ?? 0);
    const next: Errors = {};
    if (name.length < 1 || name.length > 60)
      next.name = tr('Use de 1 a 60 caracteres.', 'Use 1 to 60 characters.');
    if (dueText && !(/^\d{1,2}$/.test(dueText) && +dueText >= 1 && +dueText <= 31))
      next.due_day = tr('Use um dia de 1 a 31.', 'Use a day from 1 to 31.');
    if (row.kind === 'expense' && !category)
      next.category_id = tr('Escolha uma categoria.', 'Choose a category.');
    if (times && !times.success) next.installments = times.error.issues[0]!.message;
    if (amountChanged && !confirming && !scope)
      next.scope = tr('Escolha quando vale o novo valor.', 'Choose when the new amount applies.');
    if ((amountChanged || confirming) && !cents.success)
      next.amount = cents.error!.issues[0]!.message;
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    await send(async () => {
      await update.mutateAsync({
        p_item: row.id,
        p_name: name,
        p_category_id: category,
        p_due_day: dueText ? Number(dueText) : null,
        ...(amountChanged && {
          p_month: month,
          // Só este mês grava o total do mês.
          p_amount_cents: cents.data! * (weekly && scope === 'this_month' ? row.times : 1),
          p_scope: scope!,
        }),
        ...(reviewable && review !== (row.review_month ?? 0) && { p_review_month: review }),
        ...(times?.data !== row.installments_total &&
          times && { p_month: month, p_installments: times.data }),
        ...(confirming && {
          p_month: row.cycle_start,
          p_amount_cents: cents.data!,
          p_scope: 'from_now',
        }),
      });
      onDone();
    });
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
      {confirming && (
        <p className="text-sm text-muted">
          {tr(
            `Este ainda é o valor do ano passado. Ao salvar, vale para ${year} e os próximos anos.`,
            `This is still last year's amount. Saving sets it for ${year} and the next years.`,
          )}
        </p>
      )}
      <MoneyField
        label={
          yearly || weekly ? tr('Valor de cada vez', 'Amount each time') : tr('Valor', 'Amount')
        }
        name="amount"
        value={amount}
        onChange={(e) => setAmount(e.target.value)}
        error={errors.amount}
      />
      {weekly && (
        <p className="-mt-2 text-sm text-muted">
          {tr(
            `Neste mês: ${formatMoney(row.amount_cents)} no total.`,
            `This month: ${formatMoney(row.amount_cents)} in total.`,
          )}
        </p>
      )}
      {yearly && (
        <NumberField
          label={tr('Em quantas vezes', 'How many payments')}
          name="installments"
          defaultValue={row.installments_total}
          hint={
            confirming
              ? undefined
              : tr(
                  `Mudar vale para ${year} e os próximos anos.`,
                  `A change applies to ${year} and the next years.`,
                )
          }
          error={errors.installments}
        />
      )}
      {amountChanged && !confirming && (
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
      {!weekly && (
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
      )}
      {reviewable && <ReviewMonth current={row.review_month} />}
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
