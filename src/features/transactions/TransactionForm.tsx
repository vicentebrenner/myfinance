import { useRef, useState, type FormEvent } from 'react';
import { Alert } from '../../components/Alert';
import { Button } from '../../components/Button';
import { DateField } from '../../components/DateField';
import { Field } from '../../components/Field';
import { MoneyField } from '../../components/MoneyField';
import { Segmented } from '../../components/Segmented';
import { useSubmit } from '../../components/useSubmit';
import { earliestDate, todaySP } from '../../lib/dates';
import { centsToInput, formatMoney } from '../../lib/money';
import { parseForm, type FieldErrors } from '../auth/form';
import { useCategoryOptions, useRecentCategoryIds, type Category } from '../categories/api';
import { CardFields } from '../cards/CardFields';
import { split } from '../cards/installments';
import { CategoryPicker } from '../categories/CategoryPicker';
import { WarrantyField } from './WarrantyField';
import { useSaveInstallments, useSaveTransaction, type Transaction } from './api';
import { transactionSchema } from './schema';
import { useSuggestions, type Suggestion } from './suggestions';
import { tr } from '../../lib/i18n';

type Kind = Transaction['kind'];

const KINDS: { value: Kind; label: string }[] = [
  { value: 'expense', label: tr('Gasto', 'Expense') },
  { value: 'income', label: tr('Entrada', 'Income') },
];

/** As 3 usadas por último primeiro; depois, as outras na ordem preferida. */
function recentFirst(options: Category[], recentIds: string[]) {
  const recent = recentIds
    .map((id) => options.find((c) => c.id === id))
    .filter((c): c is Category => !!c);
  return [...recent, ...options.filter((c) => !recentIds.includes(c.id))];
}

/** Formulário do Lançar. O id nasce quando o formulário abre: reenviar repete o mesmo id. */
export function TransactionForm({
  initial,
  onDone,
  onDelete,
  onDeleteAll,
}: {
  initial?: Transaction | undefined;
  onDone: (saved: Transaction) => void;
  /** Só na edição: apaga e fecha; se falhar, o erro aparece no formulário. */
  onDelete?: (() => Promise<void>) | undefined;
  /** Só nas compras parceladas. */
  onDeleteAll?: (() => Promise<void>) | undefined;
}) {
  const [id] = useState(() => initial?.id ?? crypto.randomUUID());
  const tried = useRef(false);
  const [kind, setKind] = useState<Kind>(initial?.kind ?? 'expense');
  const [date, setDate] = useState(initial?.occurred_on ?? todaySP());
  const [errors, setErrors] = useState<FieldErrors>({});
  const { failure, send } = useSubmit();
  const categories = useCategoryOptions(initial?.category_id);
  const recent = useRecentCategoryIds();
  const save = useSaveTransaction();
  const saveInstallments = useSaveInstallments();
  const [deleting, setDeleting] = useState(false);

  async function remove(run: () => Promise<void>) {
    setDeleting(true);
    await send(run);
    setDeleting(false);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = parseForm(transactionSchema, event.currentTarget);
    const count = Number(new FormData(event.currentTarget).get('installments') ?? 1);
    if (parsed.errors) {
      setErrors(parsed.errors);
      return;
    }
    if (parsed.data.amount_cents < count) {
      setErrors({ amount: tr('O valor é baixo demais para parcelar.', 'Too small to split.') });
      return;
    }
    setErrors({});
    const row = { id, ...parsed.data };
    await send(async () => {
      const retry = tried.current;
      tried.current = true;
      if (count > 1) {
        // O mesmo id do formulário em todas: reenviar não repete a compra.
        const rows = split(row.amount_cents, count, row.occurred_on, row.description).map(
          (part, i) => ({
            ...row,
            ...part,
            id: crypto.randomUUID(),
            purchase_id: id,
            warranty_until: i === 0 ? row.warranty_until : null,
          }),
        );
        await saveInstallments.mutateAsync({ rows, retry });
        return onDone(row);
      }
      await save.mutateAsync({ row, isNew: !initial, retry });
      onDone(row);
    });
  }

  // Escolher uma sugestão remonta os campos (pela key) já preenchidos.
  const [picked, setPicked] = useState<Suggestion>();
  const [picks, setPicks] = useState(0);
  const base = picked ?? initial;
  const suggestions = (useSuggestions(!initial).data ?? []).filter((s) =>
    categories.some((c) => c.id === s.category_id),
  );

  function pick(suggestion: Suggestion) {
    setPicked(suggestion);
    setPicks(picks + 1);
    setErrors({});
  }

  const options = recentFirst(categories, recent.data ?? []);

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      {failure && <Alert tone="error">{failure}</Alert>}

      <Segmented label={tr('Tipo', 'Type')} value={kind} options={KINDS} onChange={setKind} />
      <input type="hidden" name="kind" value={kind} />

      {!initial && kind === 'expense' && suggestions.length > 0 && (
        <div role="group" aria-label={tr('Repetir um gasto', 'Repeat an expense')}>
          <p className="mb-1.5 text-sm font-medium">{tr('Repetir', 'Repeat')}</p>
          <div className="-mx-5 flex gap-2 overflow-x-auto px-5 py-0.5 md:-mx-6 md:px-6">
            {suggestions.map((s) => (
              <button
                key={`${s.category_id}:${s.description}`}
                type="button"
                onClick={() => pick(s)}
                className="flex min-h-11 shrink-0 items-center gap-2 rounded-full bg-primary-soft px-4 text-sm font-medium text-primary transition hover:brightness-97 dark:hover:brightness-115"
              >
                <span className="max-w-40 truncate">{s.description}</span>
                <span className="tabular-nums">{formatMoney(s.amount_cents)}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      <MoneyField
        key={`amount-${picks}`}
        data-autofocus
        label={tr('Valor', 'Amount')}
        name="amount"
        defaultValue={base ? centsToInput(base.amount_cents) : ''}
        error={errors.amount}
      />

      {kind === 'expense' && (
        <CategoryPicker
          key={`category-${picks}`}
          options={options}
          current={base?.category_id}
          error={errors.category_id}
        />
      )}

      <DateField
        label={tr('Data', 'Date')}
        name="occurred_on"
        min={earliestDate(initial?.occurred_on)}
        value={date}
        onChange={setDate}
        error={errors.occurred_on}
      />
      <Field
        key={`description-${picks}`}
        label={tr('Descrição (opcional)', 'Description (optional)')}
        name="description"
        maxLength={140}
        defaultValue={base?.description ?? ''}
        error={errors.description}
      />
      {kind === 'expense' ? (
        <CardFields initial={initial?.card_id} installments={!initial} />
      ) : (
        <input type="hidden" name="card_id" value={initial?.card_id ?? ''} />
      )}
      {kind === 'expense' && (
        <WarrantyField
          bought={date}
          initial={initial?.warranty_until}
          error={errors.warranty_until}
        />
      )}

      {onDeleteAll && (
        <Button
          variant="plain"
          className="self-start"
          disabled={deleting || save.isPending}
          onClick={() => void remove(onDeleteAll)}
        >
          {tr('Apagar todas as parcelas', 'Delete all installments')}
        </Button>
      )}

      {/* Preso embaixo: o Salvar fica à vista mesmo sem rolar. */}
      <div className="sticky bottom-0 z-10 -mx-5 -mb-[max(1.25rem,env(safe-area-inset-bottom))] flex gap-2 bg-surface px-5 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] md:-mx-6 md:-mb-6 md:px-6 md:pb-6 [&>*]:flex-1">
        {onDelete && (
          <Button
            variant="secondary"
            busy={deleting}
            disabled={save.isPending}
            onClick={() => void remove(onDelete)}
          >
            {tr('Apagar', 'Delete')}
          </Button>
        )}
        <Button
          type="submit"
          busy={save.isPending || saveInstallments.isPending}
          disabled={deleting}
        >
          {tr('Salvar', 'Save')}
        </Button>
      </div>
    </form>
  );
}
