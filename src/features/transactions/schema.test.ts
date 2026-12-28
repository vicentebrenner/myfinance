import { describe, expect, it } from 'vitest';
import { transactionSchema } from './schema';

const base = {
  kind: 'expense',
  amount: '12,50',
  category_id: 'c1',
  occurred_on: '2027-01-31',
  description: '',
};

function errorOf(input: object) {
  const result = transactionSchema.safeParse({ ...base, ...input });
  // O Intl separa "R$" do valor com espaço não separável.
  return result.success ? undefined : result.error.issues[0]!.message.replace(/\s/g, ' ');
}

describe('transactionSchema', () => {
  it('turns the typed amount into cents', () => {
    expect(transactionSchema.parse({ ...base, amount: '1.234,56' })).toEqual({
      kind: 'expense',
      amount_cents: 123456,
      category_id: 'c1',
      occurred_on: '2027-01-31',
      description: null,
      warranty_until: null,
      card_id: null,
    });
  });

  it('rejects zero and amounts over R$ 10.000.000,00', () => {
    const message = 'Digite um valor entre R$ 0,01 e R$ 10.000.000,00.';
    expect(errorOf({ amount: '0' })).toBe(message);
    expect(errorOf({ amount: '10.000.000,01' })).toBe(message);
    expect(errorOf({ amount: 'abc' })).toBe(message);
  });

  it('an expense needs a category', () => {
    expect(errorOf({ category_id: '' })).toBe('Escolha uma categoria.');
    expect(errorOf({ category_id: null })).toBe('Escolha uma categoria.');
  });

  it('an income never keeps a category', () => {
    expect(transactionSchema.parse({ ...base, kind: 'income' }).category_id).toBeNull();
  });

  it('blank description becomes null and long ones are rejected', () => {
    expect(transactionSchema.parse({ ...base, description: '   ' }).description).toBeNull();
    expect(transactionSchema.parse({ ...base, description: ' pão ' }).description).toBe('pão');
    expect(errorOf({ description: 'x'.repeat(141) })).toBe('Use até 140 caracteres.');
  });

  it('rejects an invalid date', () => {
    expect(errorOf({ occurred_on: '2027-02-30' })).toBe('Data inválida.');
    expect(errorOf({ occurred_on: '' })).toBe('Data inválida.');
  });
});

describe('warranty', () => {
  it('is kept for expenses only', () => {
    const input = { ...base, occurred_on: '2026-12-10', warranty_until: '2027-12-10' };
    expect(transactionSchema.parse(input).warranty_until).toBe('2027-12-10');
    expect(transactionSchema.parse({ ...input, kind: 'income' }).warranty_until).toBeNull();
  });
  it('ends after the purchase', () => {
    const input = { ...base, occurred_on: '2026-12-10', warranty_until: '2026-12-09' };
    expect(transactionSchema.safeParse(input).success).toBe(false);
  });
});
