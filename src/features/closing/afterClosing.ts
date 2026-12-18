import { monthOf } from '../../lib/dates';
import type { Closing } from './api';

type Entry = { kind: string; category_id: string | null; created_at: string; occurred_on: string };

/** Gasto lançado depois do fechamento numa categoria com total ajustado: não muda o considerado. */
export function afterClosing(t: Entry, closings: Closing[]): boolean {
  if (t.kind !== 'expense' || !t.category_id) return false;
  const closing = closings.find((c) => c.month === monthOf(t.occurred_on) && c.status === 'closed');
  return (
    !!closing &&
    closing.closing_adjustments.some((a) => a.category_id === t.category_id) &&
    new Date(t.created_at) > new Date(closing.closed_at)
  );
}
