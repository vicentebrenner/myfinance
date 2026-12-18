import { describe, expect, it } from 'vitest';
import type { Goal } from './api';
import { goalPaceText } from './goalText';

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
  movement_count: 1,
  archived_at: null,
  created_at: '2027-01-01T00:00:00Z',
};

describe('goalPaceText', () => {
  it('says how much to save per month until the deadline', () => {
    expect(text(base, '2027-02-10')).toBe('Guarde R$ 833,34 por mês até agosto de 2027.');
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
