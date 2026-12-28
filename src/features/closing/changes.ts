import type { BudgetRow } from '../budget/api';

export interface Change {
  category_id: string;
  name: string;
  now: number;
  before: number;
}

const SMALL = 10_00;

/** As categorias que mais mudaram de um mês para o outro, da maior diferença para a menor. */
export function biggestChanges(now: BudgetRow[], before: BudgetRow[], max = 4): Change[] {
  // Sem gasto no mês anterior, tudo pareceria aumento.
  if (!before.some((b) => b.spent_cents > 0)) return [];
  const byId = new Map(before.map((b) => [b.category_id, b]));
  const gone = before.filter((b) => !now.some((n) => n.category_id === b.category_id));
  return [...now.map((n) => ({ ...n, now: n.spent_cents })), ...gone.map((b) => ({ ...b, now: 0 }))]
    .map(({ category_id, name, now: spent }) => ({
      category_id,
      name,
      now: spent,
      before: byId.get(category_id)?.spent_cents ?? 0,
    }))
    .filter((c) => Math.abs(c.now - c.before) >= SMALL)
    .sort((a, b) => Math.abs(b.now - b.before) - Math.abs(a.now - a.before))
    .slice(0, max);
}
