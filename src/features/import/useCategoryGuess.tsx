import { useState } from 'react';
import { Button } from '../../components/Button';
import { tr } from '../../lib/i18n';
import { useCategories } from '../categories/api';
import { chargeName } from '../subscriptions/find';
import { CategoryChoices, type Group } from './CategoryChoices';
import { missingCategories } from './api';
import { categoryGuesser, type Known } from './guess';

interface Item {
  kind: 'expense' | 'income';
  amount_cents: number;
  categoryName: string | null;
}

/** A categoria do arquivo vale; sem ela, o app reconhece pelo nome e pergunta só o que ficar em dúvida. */
export function useCategoryGuess<T extends Item>(
  rows: T[],
  known: Known[],
  textOf: (row: T) => string | null,
) {
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const categories = useCategories().data ?? [];
  const active = categories.filter((c) => !c.archived_at);
  const guess = categoryGuesser(known, active);
  const needs = (r: T) => r.kind === 'expense' && !r.categoryName;
  const keyOf = (r: T) => chargeName(textOf(r));

  const groups = new Map<string, Group>();
  for (const r of rows.filter(needs)) {
    const key = keyOf(r);
    const group = groups.get(key);
    if (group) {
      group.count += 1;
      group.cents += r.amount_cents;
      continue;
    }
    const text = textOf(r);
    const found = guess(text);
    groups.set(key, {
      key,
      title: text || tr('Sem descrição', 'No description'),
      count: 1,
      cents: r.amount_cents,
      categoryId: answers[key] ?? found?.categoryId ?? '',
      sure: !!found?.sure,
    });
  }
  const all = [...groups.values()].sort((a, b) => b.cents - a.cents);
  const ask = all.filter((g) => !g.sure);
  const recognized = all.filter((g) => g.sure);
  const missing = ask.filter((g) => !g.categoryId);
  const created = missingCategories(rows, categories);
  const last = active.at(-1);
  const nameOf = new Map(active.map((c) => [c.id, c.name]));
  const answer = (key: string, id: string) => setAnswers((a) => ({ ...a, [key]: id }));

  return {
    blocked: missing.length > 0,
    /** Categoria que o app ou a pessoa escolheu; `undefined` quando vem do arquivo. */
    idOf: (r: T) => (needs(r) ? groups.get(keyOf(r))?.categoryId : undefined),
    labelOf: (r: T) =>
      needs(r) ? (nameOf.get(groups.get(keyOf(r))?.categoryId ?? '') ?? null) : r.categoryName,
    fields: (
      <>
        {created.length > 0 && (
          <p className="text-sm text-muted">
            {tr('Categorias novas: ', 'New categories: ')}
            {created.join(', ')}.
          </p>
        )}
        {ask.length > 0 && (
          <section aria-labelledby="ask-title" className="flex flex-col gap-2">
            <div>
              <h3 id="ask-title" className="font-semibold">
                {tr('Qual é a categoria?', 'Which category is it?')}
              </h3>
              <p className="text-sm text-muted">
                {tr(
                  'O app não tem certeza destes. Confira ou escolha.',
                  "The app isn't sure about these. Check or choose.",
                )}
              </p>
            </div>
            <CategoryChoices groups={ask} categories={active} onChange={answer} />
            {missing.length > 1 && last && (
              <Button
                small
                variant="soft"
                className="self-start"
                onClick={() =>
                  setAnswers((a) => ({
                    ...a,
                    ...Object.fromEntries(missing.map((g) => [g.key, last.id])),
                  }))
                }
              >
                {tr(
                  `Pôr os ${missing.length} que faltam em ${last.name}`,
                  `Put the other ${missing.length} in ${last.name}`,
                )}
              </Button>
            )}
          </section>
        )}
        {recognized.length > 0 && (
          <details className="text-sm">
            <summary className="cursor-pointer text-muted">
              {tr(
                `Categorias que o app reconheceu: ${recognized.length}`,
                `Categories the app recognized: ${recognized.length}`,
              )}
            </summary>
            <div className="mt-2">
              <CategoryChoices groups={recognized} categories={active} onChange={answer} />
            </div>
          </details>
        )}
      </>
    ),
  };
}
