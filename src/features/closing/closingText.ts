import { formatBRL } from '../../lib/money';

/** Resultado do mês no orçamento, a partir de quantas categorias tinham teto e quantas passaram. */
export function budgetResultText(budgetCount: number, overCount: number): string {
  if (overCount > 0)
    return `Passou em ${overCount} ${overCount === 1 ? 'categoria' : 'categorias'}`;
  return budgetCount > 0 ? 'Bateu o orçamento' : 'Sem orçamento';
}

export function categoryResultText(budgetCents: number | null, spentCents: number): string {
  if (budgetCents === null) return 'Sem orçamento';
  return spentCents > budgetCents ? `Passou ${formatBRL(spentCents - budgetCents)}` : 'Bateu';
}
