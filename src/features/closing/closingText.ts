import { formatBRL } from '../../lib/money';
import { tr } from '../../lib/i18n';

/** Resultado do mês no orçamento, a partir de quantas categorias tinham teto e quantas passaram. */
export function budgetResultText(budgetCount: number, overCount: number): string {
  if (overCount > 0)
    return tr(
      `Passou em ${overCount} ${overCount === 1 ? 'categoria' : 'categorias'}`,
      `Over budget in ${overCount} ${overCount === 1 ? 'category' : 'categories'}`,
    );
  return budgetCount > 0
    ? tr('Bateu o orçamento', 'Within budget')
    : tr('Sem orçamento', 'No budget');
}

export function categoryResultText(budgetCents: number | null, spentCents: number): string {
  if (budgetCents === null) return tr('Sem orçamento', 'No budget');
  return spentCents > budgetCents
    ? tr(
        `Passou ${formatBRL(spentCents - budgetCents)}`,
        `Over by ${formatBRL(spentCents - budgetCents)}`,
      )
    : tr('Bateu', 'On target');
}
