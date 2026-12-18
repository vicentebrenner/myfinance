import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { Alert } from '../components/Alert';
import { Button } from '../components/Button';
import { Field } from '../components/Field';
import { QueryStatus } from '../components/QueryStatus';
import {
  useArchiveCategory,
  useCategories,
  useCreateCategory,
  useRenameCategory,
  useReorderCategories,
  type Category,
} from '../features/categories/api';
import { errorMessage } from '../lib/errors';
import { tr } from '../lib/i18n';

const NAME_ERROR = tr('Use de 1 a 40 caracteres.', 'Use 1 to 40 characters.');
const small =
  'min-h-11 rounded-md px-3 text-sm text-primary underline-offset-2 hover:underline disabled:opacity-40';

function validName(text: string) {
  const name = text.trim();
  return name.length >= 1 && name.length <= 40 ? name : null;
}

function nameFrom(event: FormEvent<HTMLFormElement>, field: string) {
  event.preventDefault();
  return String(new FormData(event.currentTarget).get(field) ?? '');
}

export function Categories() {
  const categories = useCategories();
  const create = useCreateCategory();
  const rename = useRenameCategory();
  const archive = useArchiveCategory();
  const reorder = useReorderCategories();
  const [editing, setEditing] = useState<string>();
  const [error, setError] = useState<string>();
  const [newError, setNewError] = useState<string>();

  const all = categories.data ?? [];
  const active = all.filter((c) => !c.archived_at);
  const archived = all.filter((c) => c.archived_at);
  const run = (promise: Promise<unknown>) =>
    promise.then(
      () => setError(undefined),
      (e: unknown) => setError(errorMessage(e)),
    );

  function submitNew(event: FormEvent<HTMLFormElement>) {
    const form = event.currentTarget;
    const name = validName(nameFrom(event, 'name'));
    if (!name) return setNewError(NAME_ERROR);
    setNewError(undefined);
    const sort_order = Math.max(0, ...all.map((c) => c.sort_order)) + 1;
    void run(create.mutateAsync({ name, sort_order }).then(() => form.reset()));
  }

  function submitRename(event: FormEvent<HTMLFormElement>, category: Category) {
    const name = validName(nameFrom(event, 'name'));
    if (!name) return setError(NAME_ERROR);
    void run(rename.mutateAsync({ id: category.id, name }).then(() => setEditing(undefined)));
  }

  function move(index: number, step: -1 | 1) {
    const ids = active.map((c) => c.id);
    [ids[index], ids[index + step]] = [ids[index + step]!, ids[index]!];
    void run(reorder.mutateAsync(ids));
  }

  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-5 px-5 py-8">
      <div>
        <Link to="/mais" className="text-sm text-primary underline">
          {tr('Voltar para Configurações', 'Back to Settings')}
        </Link>
        <h1 className="mt-2 text-2xl font-semibold">{tr('Categorias', 'Categories')}</h1>
      </div>
      {error && <Alert tone="error">{error}</Alert>}

      <form onSubmit={submitNew} noValidate className="flex items-end gap-2">
        <div className="flex-1">
          <Field
            label={tr('Nova categoria', 'New category')}
            name="name"
            maxLength={40}
            error={newError}
          />
        </div>
        <Button type="submit" busy={create.isPending}>
          {tr('Criar', 'Create')}
        </Button>
      </form>

      <QueryStatus query={categories}>
        <ul
          aria-label={tr('Categorias ativas', 'Active categories')}
          className="divide-y divide-border rounded-lg border border-border bg-surface"
        >
          {active.map((c, i) => (
            <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-2">
              {editing === c.id ? (
                <form
                  onSubmit={(e) => submitRename(e, c)}
                  noValidate
                  className="flex w-full items-end gap-2"
                >
                  <div className="flex-1">
                    <Field
                      label={tr(`Novo nome de ${c.name}`, `New name for ${c.name}`)}
                      name="name"
                      maxLength={40}
                      defaultValue={c.name}
                      autoFocus
                    />
                  </div>
                  <Button type="submit" busy={rename.isPending}>
                    {tr('Salvar nome', 'Save name')}
                  </Button>
                  <Button variant="secondary" onClick={() => setEditing(undefined)}>
                    {tr('Cancelar', 'Cancel')}
                  </Button>
                </form>
              ) : (
                <>
                  <span className="font-medium">{c.name}</span>
                  <span className="flex flex-wrap">
                    <button
                      type="button"
                      className={small}
                      aria-label={tr(`Subir ${c.name}`, `Move up ${c.name}`)}
                      disabled={i === 0 || reorder.isPending}
                      onClick={() => move(i, -1)}
                    >
                      {tr('Subir', 'Move up')}
                    </button>
                    <button
                      type="button"
                      className={small}
                      aria-label={tr(`Descer ${c.name}`, `Move down ${c.name}`)}
                      disabled={i === active.length - 1 || reorder.isPending}
                      onClick={() => move(i, 1)}
                    >
                      {tr('Descer', 'Move down')}
                    </button>
                    <button
                      type="button"
                      className={small}
                      aria-label={tr(`Renomear ${c.name}`, `Rename ${c.name}`)}
                      onClick={() => setEditing(c.id)}
                    >
                      {tr('Renomear', 'Rename')}
                    </button>
                    <button
                      type="button"
                      className={small}
                      aria-label={tr(`Arquivar ${c.name}`, `Archive ${c.name}`)}
                      onClick={() => void run(archive.mutateAsync({ id: c.id, archived: true }))}
                    >
                      {tr('Arquivar', 'Archive')}
                    </button>
                  </span>
                </>
              )}
            </li>
          ))}
        </ul>

        {archived.length > 0 && (
          <section className="flex flex-col gap-2">
            <h2 className="text-lg font-semibold">{tr('Arquivadas', 'Archived')}</h2>
            <p className="text-sm text-muted">
              {tr(
                'Não aparecem no Lançar. Os lançamentos antigos continuam com elas.',
                "They don't show up when you add a transaction. Old transactions keep them.",
              )}
            </p>
            <ul
              aria-label={tr('Categorias arquivadas', 'Archived categories')}
              className="divide-y divide-border rounded-lg border border-border bg-surface"
            >
              {archived.map((c) => (
                <li key={c.id} className="flex items-center justify-between gap-2 px-4 py-2">
                  <span className="text-muted">{c.name}</span>
                  <button
                    type="button"
                    className={small}
                    aria-label={tr(`Restaurar ${c.name}`, `Restore ${c.name}`)}
                    onClick={() => void run(archive.mutateAsync({ id: c.id, archived: false }))}
                  >
                    {tr('Restaurar', 'Restore')}
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}
      </QueryStatus>
    </main>
  );
}
