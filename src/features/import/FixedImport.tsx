import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router';
import { Button } from '../../components/Button';
import { buttonClass } from '../../components/buttonClass';
import { QueryStatus } from '../../components/QueryStatus';
import { monthInText, monthOf, todaySP } from '../../lib/dates';
import { errorMessage } from '../../lib/errors';
import { tr } from '../../lib/i18n';
import { fetchFixed, fetchKnown, useImportFixed, useUndoFixed } from './api';
import type { Fixed } from './detect';
import { ALREADY, countOf, joined, type OnFailure } from './helpers';
import { plain } from './mapping';
import { Finished, Preview } from './parts';
import { useCategoryGuess } from './useCategoryGuess';

const keyOf = (r: { name: string; kind: string }) => `${r.kind}|${plain(r.name)}`;

/** Planilha de contas do mês: vira gasto fixo e receita, não lançamento. */
export function FixedReview({
  fixed: { items, year },
  onFailure,
  onDone,
}: {
  fixed: Fixed;
  onFailure: OnFailure;
  onDone: (ids: string[], month: string) => void;
}) {
  const run = useImportFixed();
  const [id] = useState(() => crypto.randomUUID());
  const [ids] = useState(() => new Map(items.map((r) => [r, crypto.randomUUID()])));
  const existing = useQuery({
    queryKey: ['import-check', id],
    queryFn: () => Promise.all([fetchFixed(), fetchKnown()]),
    gcTime: 0,
  });
  const [saved = [], history = []] = existing.data ?? [];
  const known = new Set(saved.map(keyOf));
  const selected = items.filter((r) => !known.has(keyOf(r)));
  const category = useCategoryGuess(selected, history, (r) => r.name);
  const today = monthOf(todaySP());
  // Planilha do ano que vem começa em janeiro.
  const month = year && year > Number(today.slice(0, 4)) ? `${year}-01-01` : today;
  const expenses = countOf(selected, 'expense');
  const incomes = countOf(selected, 'income');

  return (
    <QueryStatus query={existing}>
      <div>
        <p className="text-lg font-semibold">
          {tr(
            `Gastos fixos: ${expenses} · Receitas: ${incomes}`,
            `Fixed expenses: ${expenses} · Income: ${incomes}`,
          )}
        </p>
        <p className="text-sm text-muted">
          {tr(
            `Esta planilha é de contas que se repetem. Elas entram todo mês, a partir de ${monthInText(month)}.`,
            `This spreadsheet has bills that repeat. They come in every month, starting in ${monthInText(month)}.`,
          )}
        </p>
      </div>
      {category.fields}
      <Preview
        items={items.map((r) => ({
          key: r.line,
          title: r.name,
          detail: joined(
            r.kind === 'income' ? tr('Receita', 'Income') : category.labelOf(r),
            r.due_day !== null && tr(`dia ${r.due_day}`, `day ${r.due_day}`),
            known.has(keyOf(r)) && ALREADY,
          ),
          kind: r.kind,
          cents: r.amount_cents,
          skipped: known.has(keyOf(r)),
        }))}
      />
      <Button
        busy={run.isPending}
        disabled={selected.length === 0 || category.blocked}
        onClick={() => {
          onFailure(undefined);
          run.mutate(
            {
              rows: selected.map((r) => ({ ...category.withCategory(r), id: ids.get(r)! })),
              month,
            },
            {
              onSuccess: (created) => onDone(created, month),
              onError: (e) => onFailure(errorMessage(e)),
            },
          );
        }}
      >
        {tr('Importar', 'Import')}
      </Button>
    </QueryStatus>
  );
}

export function FixedDone({
  ids,
  month,
  onFailure,
  onClose,
}: {
  ids: string[];
  month: string;
  onFailure: OnFailure;
  onClose: () => void;
}) {
  const undo = useUndoFixed();
  return (
    <Finished
      count={ids.length}
      text={tr(
        'Eles ficam em Planejamento, nos fixos e nas receitas.',
        'You will find them in Planning, under fixed expenses and income.',
      )}
      busy={undo.isPending}
      onUndo={() =>
        undo.mutate(ids, { onSuccess: onClose, onError: (e) => onFailure(errorMessage(e)) })
      }
    >
      <Link to={`/fixos?mes=${month.slice(0, 7)}`} className={buttonClass()} onClick={onClose}>
        {tr('Ver fixos', 'See fixed expenses')}
      </Link>
    </Finished>
  );
}
