import { describe, expect, it } from 'vitest';
import type { Goal } from './api';
import { goalEstimateText, monthsToTarget, type PaceMovement } from './goalPace';

const goal: Goal = {
  id: 'g1',
  name: 'Reserva',
  target_cents: 1500000,
  balance_cents: 150000,
  deadline_month: null,
  monthly_cents: null,
  saved_this_month: false,
  movement_count: 3,
  archived_at: null,
  created_at: '2026-12-01T00:00:00Z',
};
const move = (
  occurred_on: string,
  amount_cents = 50000,
  kind: PaceMovement['kind'] = 'deposit',
): PaceMovement => ({ goal_id: 'g1', kind, amount_cents, occurred_on });
const today = '2026-12-18';

describe('monthsToTarget', () => {
  it('uses the monthly average since the first recent movement', () => {
    const moves = [move('2026-10-05'), move('2026-11-05'), move('2026-12-05')];
    expect(monthsToTarget(goal, moves, today)).toBe(27);
    expect(goalEstimateText(goal, moves, today)).toBe('No ritmo atual, chega lá em 27 meses.');
  });

  it('counts months without deposits and takes withdrawals off', () => {
    const moves = [move('2026-09-05', 200000), move('2026-12-05', 100000, 'withdrawal')];
    expect(monthsToTarget(goal, moves, today)).toBe(54);
  });

  it('has no estimate without a pace, for other goals, or too far away', () => {
    expect(monthsToTarget(goal, [], today)).toBeNull();
    expect(monthsToTarget(goal, [{ ...move('2026-12-05'), goal_id: 'x' }], today)).toBeNull();
    expect(monthsToTarget(goal, [move('2026-01-05')], today)).toBeNull();
    expect(monthsToTarget(goal, [move('2026-12-05', 100)], today)).toBeNull();
  });

  it('leaves goals with a deadline alone', () => {
    const withDeadline = { ...goal, deadline_month: '2027-12-01' };
    expect(goalEstimateText(withDeadline, [move('2026-12-05')], today)).toBeNull();
  });
});
