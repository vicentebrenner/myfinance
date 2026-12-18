import { useState, type FormEvent } from 'react';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { Dialog } from '../components/Dialog';
import { Field } from '../components/Field';
import { Icon } from '../components/Icon';
import { IconButton } from '../components/IconButton';
import { Page } from '../components/Page';
import { QueryStatus } from '../components/QueryStatus';
import { Select } from '../components/Select';
import { useToast } from '../components/useToast';
import {
  useArchiveCategory,
  useCategories,
  useCategoryUsage,
  useCreateCategory,
  useReorderCategories,
  useUpdateCategory,
  type Category,
} from '../features/categories/api';
import { CategoryBadge } from '../features/categories/CategoryBadge';
import { LookPicker, type Look } from '../features/categories/LookPicker';
import {
  readCategorySort,
  saveCategorySort,
  sortCategories,
  type CategorySort,
} from '../features/categories/sortCategories';
import { useDragOrder } from '../features/categories/useDragOrder';
import { errorMessage } from '../lib/errors';
import { tr } from '../lib/i18n';

const NAME_ERROR = tr('Use de 1 a 40 caracteres.', 'Use 1 to 40 characters.');

function nameFrom(event: FormEvent<HTMLFormElement>) {
  event.preventDefault();
  const name = String(new FormData(event.currentTarget).get('name') ?? '').trim();
  return name.length >= 1 && name.length <= 40 ? name : null;
}

const SORTS: { value: CategorySort; label: string }[] = [
  { value: 'mine', label: tr('Minha ordem', 'My order') },
  { value: 'az', label: tr('A a Z', 'A to Z') },
  { value: 'recent', label: tr('Mais recentes', 'Newest') },
  { value: 'used', label: tr('Mais usadas', 'Most used') },
];

export function Categories() {
  const categories = useCategories();
  const archive = useArchiveCategory();
  const reorder = useReorderCategories();
  const toast = useToast();
  const [sort, setSort] = useState(readCategorySort);
  const usage = useCategoryUsage(sort === 'used').data;
  const [editing, setEditing] = useState<Category>();

  const all = categories.data ?? [];
  const active = all.filter((c) => !c.archived_at);
  const archived = all.filter((c) => c.archived_at);
  const onError = (e: unknown) => toast.show(errorMessage(e));
  const save = (ids: string[]) => reorder.mutate(ids, { onError });
  // Enquanto salva, mostra a ordem nova (a lista do banco ainda é a antiga).
  const ids = reorder.isPending && reorder.variables ? reorder.variables : active.map((c) => c.id);
  const drag = useDragOrder(ids, save);
  const mine = sort === 'mine';
  const rows = mine
    ? drag.order.map((id) => active.find((c) => c.id === id)).filter((c): c is Category => !!c)
    : sortCategories(active, sort, usage);

  function move(index: number, step: -1 | 1) {
    const next = [...ids];
    [next[index], next[index + step]] = [next[index + step]!, next[index]!];
    save(next);
  }

  function setArchived(c: Category, archived: boolean) {
    archive.mutate(
      { id: c.id, archived },
      {
        onError,
        onSuccess: () =>
          archived &&
          toast.show(tr(`${c.name} arquivada.`, `${c.name} archived.`), {
            label: tr('Desfazer', 'Undo'),
            onAction: () => archive.mutate({ id: c.id, archived: false }, { onError }),
          }),
      },
    );
  }

  return (
    <Page
      title={tr('Categorias', 'Categories')}
      description={tr('Organize seus gastos do seu jeito.', 'Organize your spending your way.')}
      back={{
        to: '/configuracoes',
        label: tr('Voltar para Configurações', 'Back to Settings'),
      }}
    >
      <NewCategory nextOrder={Math.max(0, ...all.map((c) => c.sort_order)) + 1} />

      <QueryStatus query={categories}>
        <div className="w-56 [&_label]:text-muted [&>div]:flex-row [&>div]:items-center">
          <Select
            label={tr('Ordenar', 'Sort')}
            value={sort}
            onChange={(e) => {
              const next = e.target.value as CategorySort;
              saveCategorySort(next);
              setSort(next);
            }}
          >
            {SORTS.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </Select>
        </div>
        <ul
          aria-label={tr('Categorias ativas', 'Active categories')}
          className="divide-y divide-border/70 overflow-hidden rounded-card bg-surface shadow-card"
        >
          {rows.map((c, i) => (
            <li
              key={c.id}
              data-drag-id={c.id}
              className={`flex items-center gap-1 py-1.5 pr-2 pl-2 sm:pl-3 ${drag.dragging === c.id ? 'bg-primary-soft' : ''}`}
            >
              {mine && (
                <span
                  aria-hidden="true"
                  title={tr('Arraste para mudar a ordem', 'Drag to reorder')}
                  className="flex h-11 w-8 cursor-grab touch-none items-center justify-center text-muted active:cursor-grabbing"
                  {...drag.handle(c.id)}
                >
                  <Icon name="grip" />
                </span>
              )}
              <button
                type="button"
                aria-label={tr(`Editar ${c.name}`, `Edit ${c.name}`)}
                onClick={() => setEditing(c)}
                className="group flex min-h-12 min-w-0 flex-1 items-center gap-3 rounded-xl px-1 text-left"
              >
                <CategoryBadge color={c.color} icon={c.icon} />
                <span className="min-w-0 flex-1 truncate font-medium">{c.name}</span>
                <Icon name="pencil" className="size-5 text-muted group-hover:text-primary" />
              </button>
              {/* Teclado e leitor de tela mudam a ordem por estas setas, que aparecem com o foco. */}
              {mine && (
                <span className="sr-only focus-within:not-sr-only focus-within:flex">
                  <IconButton
                    icon="arrow-up"
                    label={tr(`Subir ${c.name}`, `Move up ${c.name}`)}
                    disabled={i === 0 || reorder.isPending}
                    onClick={() => move(i, -1)}
                    className="hover:text-primary"
                  />
                  <IconButton
                    icon="arrow-down"
                    label={tr(`Descer ${c.name}`, `Move down ${c.name}`)}
                    disabled={i === rows.length - 1 || reorder.isPending}
                    onClick={() => move(i, 1)}
                    className="hover:text-primary"
                  />
                </span>
              )}
              <IconButton
                icon="archive"
                label={tr(`Arquivar ${c.name}`, `Archive ${c.name}`)}
                onClick={() => setArchived(c, true)}
              />
            </li>
          ))}
        </ul>

        {archived.length > 0 && (
          <details>
            <summary className="min-h-11 cursor-pointer content-center font-medium">
              {tr(`Arquivadas (${archived.length})`, `Archived (${archived.length})`)}
            </summary>
            <p className="mb-2 text-sm text-muted">
              {tr(
                'Não aparecem no Lançar. Os lançamentos antigos continuam com elas.',
                "They don't show up when you add a transaction. Old transactions keep them.",
              )}
            </p>
            <ul
              aria-label={tr('Categorias arquivadas', 'Archived categories')}
              className="divide-y divide-border/70 overflow-hidden rounded-card bg-surface shadow-card"
            >
              {archived.map((c) => (
                <li key={c.id} className="flex items-center gap-3 px-4 py-2">
                  <CategoryBadge color="gray" icon={c.icon} />
                  <span className="min-w-0 flex-1 truncate text-muted">{c.name}</span>
                  <Button
                    small
                    variant="soft"
                    icon="restore"
                    aria-label={tr(`Restaurar ${c.name}`, `Restore ${c.name}`)}
                    onClick={() => setArchived(c, false)}
                  >
                    {tr('Restaurar', 'Restore')}
                  </Button>
                </li>
              ))}
            </ul>
          </details>
        )}
      </QueryStatus>

      {editing && (
        <Dialog
          title={tr('Editar categoria', 'Edit category')}
          onClose={() => setEditing(undefined)}
        >
          <EditCategory category={editing} onDone={() => setEditing(undefined)} />
        </Dialog>
      )}
    </Page>
  );
}

/** Nome, cor e ícone na mesma linha. Sem escolher, a cor e o ícone saem do nome. */
function NewCategory({ nextOrder }: { nextOrder: number }) {
  const create = useCreateCategory();
  const toast = useToast();
  const [look, setLook] = useState<Look>();
  const [picking, setPicking] = useState(false);
  const [error, setError] = useState<string>();

  function submit(event: FormEvent<HTMLFormElement>) {
    const form = event.currentTarget;
    const name = nameFrom(event);
    setError(name ? undefined : NAME_ERROR);
    if (!name) return;
    create.mutate(
      { name, sort_order: nextOrder, ...look },
      {
        onError: (e) => setError(errorMessage(e)),
        onSuccess: () => {
          form.reset();
          setLook(undefined);
          setPicking(false);
          toast.show(tr('Categoria criada.', 'Category created.'));
        },
      },
    );
  }

  return (
    <Card>
      <form onSubmit={submit} noValidate className="flex flex-col gap-4">
        <div className="flex items-end gap-3">
          <button
            type="button"
            aria-label={tr('Escolher cor e ícone', 'Choose color and icon')}
            title={tr('Escolher cor e ícone', 'Choose color and icon')}
            aria-expanded={picking}
            onClick={() => setPicking(!picking)}
            className="mb-0.5 rounded-xl p-0.5 ring-border hover:ring-2"
          >
            <CategoryBadge color={look?.color} icon={look?.icon} />
          </button>
          <div className="min-w-0 flex-1">
            <Field
              label={tr('Nova categoria', 'New category')}
              name="name"
              maxLength={40}
              autoComplete="off"
              aria-invalid={!!error}
            />
          </div>
          <Button type="submit" busy={create.isPending} className="mb-0.5">
            {tr('Criar', 'Create')}
          </Button>
        </div>
        {error && (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        )}
        {picking && <LookPicker look={look ?? { color: 'gray', icon: 'tag' }} onChange={setLook} />}
      </form>
    </Card>
  );
}

function EditCategory({ category, onDone }: { category: Category; onDone: () => void }) {
  const update = useUpdateCategory();
  const toast = useToast();
  const [look, setLook] = useState<Look>({ color: category.color, icon: category.icon });
  const [error, setError] = useState<string>();

  function submit(event: FormEvent<HTMLFormElement>) {
    const name = nameFrom(event);
    setError(name ? undefined : NAME_ERROR);
    if (!name) return;
    update.mutate(
      { id: category.id, name, ...look },
      {
        onError: (e) => setError(errorMessage(e)),
        onSuccess: () => {
          onDone();
          toast.show(tr('Categoria salva.', 'Category saved.'));
        },
      },
    );
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-5">
      <div className="flex justify-center">
        <CategoryBadge color={look.color} icon={look.icon} />
      </div>
      <Field
        label={tr('Nome', 'Name')}
        name="name"
        maxLength={40}
        autoComplete="off"
        defaultValue={category.name}
        error={error}
      />
      <LookPicker look={look} onChange={setLook} />
      <Button type="submit" busy={update.isPending}>
        {tr('Salvar', 'Save')}
      </Button>
    </form>
  );
}
