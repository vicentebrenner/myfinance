import { describe, expect, it } from 'vitest';
import { budgetResultText, categoryResultText } from './closingText';

const text = (s: string) => s.replace(/\s/g, ' ');

describe('budgetResultText', () => {
  it('says there was no budget', () => {
    expect(budgetResultText(0, 0)).toBe('Sem limite definido');
  });
  it('says the budget was met', () => {
    expect(budgetResultText(3, 0)).toBe('Dentro do orçamento');
  });
  it('counts the categories over the budget', () => {
    expect(budgetResultText(3, 1)).toBe('Passou em 1 categoria');
    expect(budgetResultText(3, 2)).toBe('Passou em 2 categorias');
  });
});

describe('categoryResultText', () => {
  it('handles no budget, met and over', () => {
    expect(categoryResultText(null, 5000)).toBe('Sem limite definido');
    expect(categoryResultText(5000, 5000)).toBe('Dentro do limite');
    expect(text(categoryResultText(5000, 9000))).toBe('Passou R$ 40,00');
  });
});
