import { formatMoney } from '../../lib/money';
import { tr } from '../../lib/i18n';

/** Resultado do mês no orçamento, a partir de quantas categorias tinham limite e quantas passaram. */
export function budgetResultText(budgetCount: number, overCount: number): string {
  if (overCount > 0)
    return tr(
      `Passou em ${overCount} ${overCount === 1 ? 'categoria' : 'categorias'}`,
      `Over budget in ${overCount} ${overCount === 1 ? 'category' : 'categories'}`,
    );
  return budgetCount > 0
    ? tr('Dentro do orçamento', 'Within budget')
    : tr('Sem limite definido', 'No limit set');
}

export function categoryResultText(budgetCents: number | null, spentCents: number): string {
  if (budgetCents === null) return tr('Sem limite definido', 'No limit set');
  return spentCents > budgetCents
    ? tr(
        `Passou ${formatMoney(spentCents - budgetCents)}`,
        `Over by ${formatMoney(spentCents - budgetCents)}`,
      )
    : tr('Dentro do limite', 'Within the limit');
}
