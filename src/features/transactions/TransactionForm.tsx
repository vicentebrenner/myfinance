import { useRef, useState, type FormEvent } from 'react';
import { Alert } from '../../components/Alert';
import { Button } from '../../components/Button';
import { DateField } from '../../components/DateField';
import { Field } from '../../components/Field';
import { MoneyField } from '../../components/MoneyField';
import { Segmented } from '../../components/Segmented';
import { todaySP } from '../../lib/dates';
import { errorMessage } from '../../lib/errors';
import { centsToInput } from '../../lib/money';
import { parseForm, type FieldErrors } from '../auth/form';
import { useCategories, useRecentCategoryIds, type Category } from '../categories/api';
import { CategoryPicker } from '../categories/CategoryPicker';
import { useSaveTransaction, type Transaction } from './api';
import { transactionSchema } from './schema';
import { tr } from '../../lib/i18n';

type Kind = Transaction['kind'];

const KINDS: { value: Kind; label: string }[] = [
  { value: 'expense', label: tr('Gasto', 'Expense') },
  { value: 'income', label: tr('Entrada', 'Income') },
];

/** As 3 recentes primeiro, depois as ativas na ordem; a categoria do lançamento editado aparece mesmo arquivada. */
function orderCategories(all: Category[], recentIds: string[], currentId?: string | null) {
  const visible = all.filter((c) => !c.archived_at || c.id === currentId);
  const recent = recentIds
    .map((id) => visible.find((c) => c.id === id))
    .filter((c): c is Category => !!c);
  return [...recent, ...visible.filter((c) => !recentIds.includes(c.id))];
}

/** Formulário do Lançar. O id nasce quando o formulário abre: reenviar repete o mesmo id. */
export function TransactionForm({
  initial,
  onDone,
  onDelete,
}: {
  initial?: Transaction | undefined;
  onDone: (saved: Transaction) => void;
  /** Só na edição: apaga e fecha; se falhar, o erro aparece no formulário. */
  onDelete?: (() => Promise<void>) | undefined;
}) {
  const [id] = useState(() => initial?.id ?? crypto.randomUUID());
  const sending = useRef(false);
  const tried = useRef(false);
  const [kind, setKind] = useState<Kind>(initial?.kind ?? 'expense');
  const [errors, setErrors] = useState<FieldErrors>({});
  const [failure, setFailure] = useState<string>();
  const categories = useCategories();
  const recent = useRecentCategoryIds();
  const save = useSaveTransaction();
  const [deleting, setDeleting] = useState(false);

  async function remove() {
    setFailure(undefined);
    setDeleting(true);
    try {
      await onDelete!();
    } catch (e) {
      setFailure(errorMessage(e));
      setDeleting(false);
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending.current) return;
    const parsed = parseForm(transactionSchema, event.currentTarget);
    if (parsed.errors) {
      setErrors(parsed.errors);
      return;
    }
    setErrors({});
    setFailure(undefined);
    sending.current = true;
    const row = { id, ...parsed.data };
    try {
      await save.mutateAsync({ row, isNew: !initial, retry: tried.current });
      onDone(row);
    } catch (e) {
      tried.current = true;
      setFailure(errorMessage(e));
    } finally {
      sending.current = false;
    }
  }

  const options = orderCategories(categories.data ?? [], recent.data ?? [], initial?.category_id);

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      {failure && <Alert tone="error">{failure}</Alert>}

      <Segmented label={tr('Tipo', 'Type')} value={kind} options={KINDS} onChange={setKind} />
      <input type="hidden" name="kind" value={kind} />

      <MoneyField
        data-autofocus
        label={tr('Valor', 'Amount')}
        name="amount"
        defaultValue={initial ? centsToInput(initial.amount_cents) : ''}
        error={errors.amount}
      />

      {kind === 'expense' && (
        <CategoryPicker
          options={options}
          current={initial?.category_id}
          error={errors.category_id}
        />
      )}

      <DateField
        label={tr('Data', 'Date')}
        name="occurred_on"
        defaultValue={initial?.occurred_on ?? todaySP()}
        error={errors.occurred_on}
      />
      <Field
        label={tr('Descrição (opcional)', 'Description (optional)')}
        name="description"
        maxLength={140}
        defaultValue={initial?.description ?? ''}
        error={errors.description}
      />

      <div className="flex gap-2 [&>*]:flex-1">
        {onDelete && (
          <Button variant="secondary" busy={deleting} disabled={save.isPending} onClick={remove}>
            {tr('Apagar', 'Delete')}
          </Button>
        )}
        <Button type="submit" busy={save.isPending} disabled={deleting}>
          {tr('Salvar', 'Save')}
        </Button>
      </div>
    </form>
  );
}
