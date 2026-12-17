import { useRef, useState, type FormEvent } from 'react';
import { Alert } from '../../components/Alert';
import { Button } from '../../components/Button';
import { Field } from '../../components/Field';
import { todaySP } from '../../lib/dates';
import { errorMessage } from '../../lib/errors';
import { centsToInput } from '../../lib/money';
import { parseForm, type FieldErrors } from '../auth/form';
import { useCategories, useRecentCategoryIds, type Category } from '../categories/api';
import { useSaveTransaction, type Transaction } from './api';
import { transactionSchema } from './schema';

type Kind = Transaction['kind'];

const KINDS: { value: Kind; label: string }[] = [
  { value: 'expense', label: 'Gasto' },
  { value: 'income', label: 'Entrada' },
];

const chip =
  'flex min-h-11 cursor-pointer items-center rounded-full border border-border px-4 text-sm has-checked:border-primary has-checked:bg-primary-btn has-checked:text-on-primary has-focus-visible:outline-2 has-focus-visible:outline-primary';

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
      await save.mutateAsync({ row, isNew: !initial });
      onDone(row);
    } catch (e) {
      setFailure(errorMessage(e));
    } finally {
      sending.current = false;
    }
  }

  const options = orderCategories(categories.data ?? [], recent.data ?? [], initial?.category_id);

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      {failure && <Alert tone="error">{failure}</Alert>}

      <fieldset className="flex gap-2">
        <legend className="sr-only">Tipo</legend>
        {KINDS.map((k) => (
          <label key={k.value} className={chip}>
            <input
              type="radio"
              name="kind"
              value={k.value}
              checked={kind === k.value}
              onChange={() => setKind(k.value)}
              className="sr-only"
            />
            {k.label}
          </label>
        ))}
      </fieldset>

      <Field
        label="Valor"
        name="amount"
        inputMode="decimal"
        autoComplete="off"
        placeholder="0,00"
        defaultValue={initial ? centsToInput(initial.amount_cents) : ''}
        error={errors.amount}
      />

      {kind === 'expense' && (
        <fieldset
          className="flex flex-col gap-2"
          aria-describedby={errors.category_id ? `${id}-category-error` : undefined}
        >
          <legend className="mb-1 text-sm font-medium">Categoria</legend>
          {categories.isError ? (
            <Alert tone="error">
              {errorMessage(categories.error)}{' '}
              <button type="button" className="underline" onClick={() => categories.refetch()}>
                Tentar de novo
              </button>
            </Alert>
          ) : (
            <div className="flex flex-wrap gap-2">
              {options.map((c) => (
                <label key={c.id} className={chip}>
                  <input
                    type="radio"
                    name="category_id"
                    value={c.id}
                    defaultChecked={c.id === initial?.category_id}
                    className="sr-only"
                  />
                  {c.name}
                </label>
              ))}
            </div>
          )}
          {errors.category_id && (
            <p id={`${id}-category-error`} className="text-sm text-danger">
              {errors.category_id}
            </p>
          )}
        </fieldset>
      )}

      <Field
        label="Data"
        name="occurred_on"
        type="date"
        defaultValue={initial?.occurred_on ?? todaySP()}
        error={errors.occurred_on}
      />
      <Field
        label="Descrição (opcional)"
        name="description"
        maxLength={140}
        defaultValue={initial?.description ?? ''}
        error={errors.description}
      />

      <div className="flex gap-2 [&>*]:flex-1">
        {onDelete && (
          <Button variant="secondary" busy={deleting} disabled={save.isPending} onClick={remove}>
            Apagar
          </Button>
        )}
        <Button type="submit" busy={save.isPending} disabled={deleting}>
          Salvar
        </Button>
      </div>
    </form>
  );
}
