import { useState, type FormEvent } from 'react';
import { Alert } from '../../components/Alert';
import { Button } from '../../components/Button';
import { chip } from '../../components/chip';
import { DateField, MonthField } from '../../components/DateField';
import { Field } from '../../components/Field';
import { MoneyField } from '../../components/MoneyField';
import { NumberField } from '../../components/NumberField';
import { Select } from '../../components/Select';
import { useSubmit } from '../../components/useSubmit';
import { addMonths, earliestDate, monthOf, todaySP } from '../../lib/dates';
import { centsToInput } from '../../lib/money';
import { parseForm, type FieldErrors } from '../auth/form';
import { useCreateRecurring } from './api';
import { CategoryChoice } from './CategoryChoice';
import { ReviewMonth } from './ReviewMonth';
import { MAX_INSTALLMENTS, recurringCreateSchema } from './schema';
import { tr } from '../../lib/i18n';

type Schedule = 'open_ended' | 'fixed_term' | 'installment' | 'yearly' | 'every' | 'weekly';

const SCHEDULES: { value: Schedule; label: string }[] = [
  { value: 'open_ended', label: tr('Sem fim', 'No end date') },
  { value: 'fixed_term', label: tr('Com fim', 'With end date') },
  { value: 'installment', label: tr('Parcelado', 'Installments') },
  { value: 'weekly', label: tr('Por semana', 'Weekly') },
  { value: 'yearly', label: tr('Todo ano', 'Every year') },
  { value: 'every', label: tr('De meses em meses', 'Every few months') },
];

/** Valores já preenchidos: exemplos prontos e assinaturas encontradas. */
export interface RecurringPreset {
  name?: string;
  amount_cents?: number;
  category_id?: string | null;
  due_day?: number;
  yearly?: boolean;
}

/** Cadastro de gasto fixo ou renda. O id nasce quando o formulário abre: reenviar repete o mesmo id. */
export function RecurringForm({
  kind,
  month,
  preset = {},
  onDone,
}: {
  kind: 'expense' | 'income';
  month: string;
  preset?: RecurringPreset;
  onDone: () => void;
}) {
  const [id] = useState(() => crypto.randomUUID());
  const [schedule, setSchedule] = useState<Schedule>(preset.yearly ? 'yearly' : 'open_ended');
  const [errors, setErrors] = useState<FieldErrors>({});
  const { failure, send } = useSubmit();
  const create = useCreateRecurring();
  const current = monthOf(todaySP());
  const schedules =
    kind === 'income' ? SCHEDULES.filter((s) => s.value !== 'installment') : SCHEDULES;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = parseForm(recurringCreateSchema, event.currentTarget);
    if (parsed.errors) {
      setErrors(parsed.errors);
      return;
    }
    setErrors({});
    await send(async () => {
      await create.mutateAsync({ p_id: id, ...parsed.data });
      onDone();
    });
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      {failure && <Alert tone="error">{failure}</Alert>}
      <input type="hidden" name="kind" value={kind} />
      <Field
        label={tr('Nome', 'Name')}
        name="name"
        maxLength={60}
        autoComplete="off"
        data-autofocus
        defaultValue={preset.name}
        error={errors.name}
      />
      <MoneyField
        label={
          schedule === 'installment'
            ? tr('Valor da parcela', 'Installment amount')
            : schedule === 'yearly' || schedule === 'weekly'
              ? tr('Valor de cada vez', 'Amount each time')
              : tr('Valor', 'Amount')
        }
        name="amount"
        defaultValue={preset.amount_cents ? centsToInput(preset.amount_cents) : ''}
        error={errors.amount}
      />
      {kind === 'expense' && (
        <CategoryChoice current={preset.category_id} error={errors.category_id} />
      )}
      {schedule !== 'weekly' && (
        <NumberField
          label={
            kind === 'income'
              ? tr('Dia em que cai (opcional)', 'Day it comes in (optional)')
              : tr('Dia de vencimento (opcional)', 'Due day (optional)')
          }
          name="due_day"
          defaultValue={preset.due_day}
          error={errors.due_day}
        />
      )}

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-sm font-medium">{tr('Tipo', 'Type')}</legend>
        <div className="flex flex-wrap gap-2">
          {schedules.map((s) => (
            <label key={s.value} className={chip}>
              <input
                type="radio"
                name="schedule"
                value={s.value}
                checked={schedule === s.value}
                onChange={() => setSchedule(s.value)}
                className="sr-only"
              />
              {s.label}
            </label>
          ))}
        </div>
      </fieldset>

      {schedule === 'weekly' ? (
        <>
          <Select label={tr('Repete a cada', 'Repeats every')} name="every_weeks">
            <option value="1">{tr('Semana', 'Week')}</option>
            <option value="2">{tr('2 semanas', '2 weeks')}</option>
          </Select>
          <DateField
            label={tr('Primeiro dia', 'First day')}
            name="first_day"
            min={earliestDate(month)}
            error={errors.first_day}
          />
          <p className="-mt-2 text-sm text-muted">
            {tr(
              'Repete no mesmo dia da semana. O mês soma quantas vezes ele cai.',
              'Repeats on the same weekday. Each month adds up how many times it happens.',
            )}
          </p>
        </>
      ) : (
        <MonthField
          label={
            schedule === 'installment'
              ? tr('Mês da primeira parcela', 'Month of the first installment')
              : schedule === 'yearly' || schedule === 'every'
                ? tr('Primeiro mês', 'First month')
                : tr('Mês de início', 'Start month')
          }
          name="start_month"
          // Um parcelamento pode já estar no meio.
          min={
            schedule === 'installment'
              ? addMonths(current, 1 - MAX_INSTALLMENTS)
              : earliestDate(month)
          }
          defaultValue={month}
          error={errors.start_month}
        />
      )}
      {schedule === 'fixed_term' && (
        <MonthField
          label={tr('Mês de fim', 'End month')}
          name="end_month"
          min={current}
          error={errors.end_month}
        />
      )}
      {schedule === 'installment' && (
        <NumberField
          label={tr('Número de parcelas', 'Number of installments')}
          name="installments"
          error={errors.installments}
        />
      )}
      {schedule === 'yearly' && (
        <NumberField
          label={tr('Em quantas vezes', 'How many payments')}
          name="installments"
          defaultValue="1"
          hint={tr(
            'Uma por mês, e volta no ano seguinte. À vista, deixe 1.',
            'One per month, then it comes back the next year. Paid at once? Keep 1.',
          )}
          error={errors.installments}
        />
      )}
      {schedule === 'every' && (
        <Select label={tr('Repete a cada', 'Repeats every')} name="every_months">
          {[2, 3, 4, 6].map((n) => (
            <option key={n} value={n}>
              {tr(`${n} meses`, `${n} months`)}
            </option>
          ))}
        </Select>
      )}

      {kind === 'expense' && (schedule === 'open_ended' || schedule === 'fixed_term') && (
        <ReviewMonth />
      )}

      <Button type="submit" busy={create.isPending}>
        {tr('Salvar', 'Save')}
      </Button>
    </form>
  );
}
