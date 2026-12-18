import { expect, test } from 'vitest';
import { goalLook } from './goalLook';
import { goalPercent } from './goalPercent';
import { balanceByMonth } from './balanceByMonth';

test('the percentage never says 100 before the target is reached', () => {
  expect(goalPercent({ balance_cents: 0, target_cents: 1000 })).toBe(0);
  expect(goalPercent({ balance_cents: 999, target_cents: 1000 })).toBe(99);
  expect(goalPercent({ balance_cents: 5000, target_cents: 1000 })).toBe(100);
});

test('the icon follows the name, with or without accents', () => {
  expect(goalLook('Reserva de emergência').icon).toBe('shield');
  expect(goalLook('Viagem para o Chile').icon).toBe('plane');
  expect(goalLook('Férias').icon).toBe('plane');
  expect(goalLook('Sonho').icon).toBe('piggy');
});

test('the balance accumulates month by month, filling months without movements', () => {
  const m = (occurred_on: string, kind: 'deposit' | 'withdrawal', amount_cents: number) => ({
    occurred_on,
    kind,
    amount_cents,
  });
  expect(
    balanceByMonth(
      [
        m('2027-03-10', 'withdrawal', 50),
        m('2027-01-05', 'deposit', 100),
        m('2027-01-20', 'deposit', 30),
      ],
      '2027-04-01',
    ),
  ).toEqual([
    { month: '2027-01-01', cents: 130 },
    { month: '2027-02-01', cents: 130 },
    { month: '2027-03-01', cents: 80 },
    { month: '2027-04-01', cents: 80 },
  ]);
  expect(balanceByMonth([], '2027-04-01')).toEqual([]);
});
