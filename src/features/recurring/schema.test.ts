import { describe, expect, it } from 'vitest';
import { amountSchema, recurringCreateSchema } from './schema';

const base = {
  kind: 'expense',
  schedule: 'open_ended',
  name: 'Internet',
  category_id: 'c1',
  amount: '99,90',
  due_day: '10',
  start_month: '2027-01-01',
  end_month: '',
  installments: '',
};

function errorOf(input: object) {
  const result = recurringCreateSchema.safeParse({ ...base, ...input });
  // O Intl separa "R$" do valor com espaço não separável.
  return result.success ? undefined : result.error.issues[0]!.message.replace(/\s/g, ' ');
}

describe('recurringCreateSchema', () => {
  it('turns the form into create_recurring_item arguments', () => {
    expect(recurringCreateSchema.parse(base)).toEqual({
      p_kind: 'expense',
      p_schedule: 'open_ended',
      p_name: 'Internet',
      p_category_id: 'c1',
      p_amount_cents: 9990,
      p_due_day: 10,
      p_start_month: '2027-01-01',
    });
  });

  it('a bill that comes back sends how often and how many payments', () => {
    expect(
      recurringCreateSchema.parse({ ...base, schedule: 'yearly', installments: '6' }),
    ).toMatchObject({ p_schedule: 'cycle', p_every_months: 12, p_installments_total: 6 });
    expect(
      recurringCreateSchema.parse({ ...base, schedule: 'every', every_months: '2' }),
    ).toMatchObject({ p_schedule: 'cycle', p_every_months: 2, p_installments_total: 1 });
    for (const installments of ['', '0', '13'])
      expect(errorOf({ schedule: 'yearly', installments })).toBe('Use de 1 a 12 vezes.');
  });

  it('a weekly bill sends the first day and how often', () => {
    const form = {
      ...base,
      schedule: 'weekly',
      start_month: undefined,
      due_day: undefined,
      every_weeks: '2',
      first_day: '2027-01-12',
    };
    const args = recurringCreateSchema.parse(form);
    expect(args).toMatchObject({
      p_schedule: 'weekly',
      p_start_month: '2027-01-01',
      p_every_weeks: 2,
      p_first_day: '2027-01-12',
    });
    expect(errorOf({ ...form, first_day: '' })).toBe('Escolha o primeiro dia.');
    expect(errorOf({ start_month: '' })).toBe('Escolha o mês de início.');
  });

  it('sends the month to check the price only when chosen', () => {
    expect(recurringCreateSchema.parse({ ...base, review_month: '3' }).p_review_month).toBe(3);
    expect(recurringCreateSchema.parse({ ...base, review_month: '' })).not.toHaveProperty(
      'p_review_month',
    );
  });

  it('sends the installments and lets the database compute the end', () => {
    const args = recurringCreateSchema.parse({
      ...base,
      schedule: 'installment',
      installments: '10',
      end_month: '2027-05-01',
    });
    expect(args.p_installments_total).toBe(10);
    expect(args.p_end_month).toBeUndefined();
  });

  it('checks the installments count', () => {
    expect(errorOf({ schedule: 'installment', installments: '1' })).toBe(
      'Use de 2 a 420 parcelas.',
    );
    expect(errorOf({ schedule: 'installment', installments: '421' })).toBe(
      'Use de 2 a 420 parcelas.',
    );
  });

  it('needs an end not before the start for a fixed term', () => {
    expect(errorOf({ schedule: 'fixed_term', end_month: '2026-12-01' })).toBe(
      'O fim não pode ser antes do início.',
    );
    expect(errorOf({ schedule: 'fixed_term', end_month: '' })).toBe('Escolha o mês de fim.');
    expect(
      recurringCreateSchema.parse({ ...base, schedule: 'fixed_term', end_month: '2027-06-01' })
        .p_end_month,
    ).toBe('2027-06-01');
  });

  it('accepts an empty due day and rejects 32', () => {
    expect(recurringCreateSchema.parse({ ...base, due_day: '' }).p_due_day).toBeUndefined();
    expect(errorOf({ due_day: '32' })).toBe('Use um dia de 1 a 31.');
  });

  it('checks name, amount and category', () => {
    expect(errorOf({ name: '  ' })).toBe('Use de 1 a 60 caracteres.');
    expect(errorOf({ amount: '0' })).toBe('Digite um valor entre R$ 0,01 e R$ 10.000.000,00.');
    expect(errorOf({ category_id: null })).toBe('Escolha uma categoria.');
  });

  it('income has no category and cannot be an installment', () => {
    expect(recurringCreateSchema.parse({ ...base, kind: 'income' }).p_category_id).toBeUndefined();
    expect(errorOf({ kind: 'income', schedule: 'installment', installments: '3' })).toBe(
      'Renda não pode ser parcelada.',
    );
  });
});

describe('amountSchema', () => {
  it('accepts zero only when allowed', () => {
    expect(amountSchema(true).parse('0')).toBe(0);
    expect(amountSchema(true).parse('1.234,56')).toBe(123456);
    expect(amountSchema(false).safeParse('0').success).toBe(false);
  });
});
