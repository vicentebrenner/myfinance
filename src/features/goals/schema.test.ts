import { describe, expect, it } from 'vitest';
import { goalSchema, movementSchema } from './schema';

describe('goalSchema', () => {
  it('turns the form into columns', () => {
    expect(goalSchema.parse({ name: ' Viagem ', target: '6.000,00', deadline: '2027-08' })).toEqual(
      {
        name: 'Viagem',
        target_cents: 600000,
        deadline_month: '2027-08-01',
      },
    );
  });

  it('accepts no deadline', () => {
    expect(goalSchema.parse({ name: 'Reserva', target: '100', deadline: '' }).deadline_month).toBe(
      null,
    );
  });

  it('refuses an empty name and a zero target', () => {
    const r = goalSchema.safeParse({ name: ' ', target: '0', deadline: '' });
    expect(r.success).toBe(false);
    expect(r.error?.issues.map((i) => i.path[0])).toEqual(['name', 'target']);
  });
});

describe('movementSchema', () => {
  it('refuses an invalid date', () => {
    expect(movementSchema.safeParse({ amount: '10', occurred_on: '2027-02-30' }).success).toBe(
      false,
    );
  });
});
