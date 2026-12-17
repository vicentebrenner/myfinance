import { describe, expect, it } from 'vitest';
import type { RecurringStatusRow } from '../recurring/api';
import { dueSoon } from './dueSoon';

const item = (name: string, due_on: string, status: string | null, kind = 'expense') =>
  ({ id: name, name, due_on, status, kind }) as RecurringStatusRow;

describe('dueSoon', () => {
  it('keeps unpaid expenses due in the next 7 days and late ones, by due date', () => {
    const rows = [
      item('fora', '2027-02-05', 'pending'),
      item('virada', '2027-02-03', 'pending'),
      item('pago', '2027-01-30', 'paid'),
      item('atrasado', '2027-01-10', 'late'),
      item('receita', '2027-01-29', null, 'income'),
    ];
    expect(dueSoon(rows, '2027-01-28').map((r) => r.name)).toEqual(['atrasado', 'virada']);
  });
});
