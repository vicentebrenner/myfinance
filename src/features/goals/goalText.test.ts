import { describe, expect, it } from 'vitest';
import type { Goal } from './api';
import { goalPaceText, planText } from './goalText';

// O Intl separa "R$" do valor com espaço não separável.
const text = (...args: Parameters<typeof goalPaceText>) =>
  goalPaceText(...args)?.replace(/\s/g, ' ');

const base: Goal = {
  id: '1',
  name: 'Viagem',
  target_cents: 600000,
  balance_cents: 100000,
  deadline_month: '2027-08-01',
  monthly_cents: 83334,
  saved_this_month: false,
  movement_count: 1,
  archived_at: null,
  created_at: '2027-01-01T00:00:00Z',
};

describe('goalPaceText', () => {
  it('says how much to save per month until the deadline', () => {
    expect(text(base, '2027-02-10')).toBe('Guarde R$ 833,34 por mês até agosto de 2027.');
  });

  it('moves on to the next months after saving in this one', () => {
    const saved = { ...base, saved_this_month: true };
    expect(text(saved, '2027-02-10')).toBe(
      'A partir de março de 2027, guarde R$ 833,34 por mês até agosto de 2027.',
    );
    expect(text(saved, '2027-07-10')).toBe('Guarde R$ 833,34 em agosto de 2027.');
    expect(text(saved, '2027-08-10')).toBe('Guarde R$ 833,34 ainda este mês.');
  });

  it('says what is missing without a deadline', () => {
    expect(text({ ...base, deadline_month: null, monthly_cents: null })).toBe(
      'Faltam R$ 5.000,00.',
    );
  });

  it('tells when the deadline passed', () => {
    expect(text(base, '2027-09-01')).toBe('O prazo passou. Faltam R$ 5.000,00.');
  });

  it('celebrates the target', () => {
    expect(text({ ...base, balance_cents: 600000 })).toBe('Meta atingida.');
  });
});

describe('planText', () => {
  const plan = (target: number | null, deadline: string, balance = 0, saved = false) =>
    planText(target, deadline, balance, saved, '2026-12-20')?.replace(/\s/g, ' ');

  it('splits the target by the months, counting the current one', () => {
    expect(plan(100000, '2027-09-01')).toBe(
      'Guarde R$ 100,00 por mês durante 10 meses para chegar na meta no prazo.',
    );
  });

  it('rounds up so the target is reached', () => {
    expect(plan(100000, '2027-02-01')).toContain('R$ 333,34 por mês durante 3 meses');
  });

  it('asks for everything when the deadline is this month', () => {
    expect(plan(100000, '2026-12-01')).toBe(
      'Guarde R$ 1.000,00 ainda este mês para chegar na meta.',
    );
  });

  it('takes off what is already saved', () => {
    expect(plan(100000, '2027-09-01', 50000)).toContain('R$ 50,00 por mês');
  });

  it('leaves this month out after saving in it', () => {
    expect(plan(100000, '2027-09-01', 5000, true)).toBe(
      'Guarde R$ 105,56 por mês nos próximos 9 meses para chegar na meta no prazo.',
    );
    expect(plan(100000, '2027-01-01', 5000, true)).toContain('R$ 950,00 no mês que vem');
    expect(plan(100000, '2026-12-01', 5000, true)).toContain('R$ 950,00 ainda este mês');
  });

  it('says nothing without target, without deadline, late or done', () => {
    expect(plan(null, '2027-09-01')).toBeUndefined();
    expect(plan(100000, '')).toBeUndefined();
    expect(plan(100000, '2026-11-01')).toBeUndefined();
    expect(plan(100000, '2027-09-01', 100000)).toBeUndefined();
  });
});
