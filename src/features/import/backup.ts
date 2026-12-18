import type { Json } from '../../types/database';

export interface Restored {
  transactions: number;
  recurring: number;
  goals: number;
  budgets: number;
  closings: number;
}

export interface Backup {
  /** Dia em que foi feito, 'YYYY-MM-DD'. */
  day: string;
  counts: Restored;
  data: Json;
}

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** O arquivo que o próprio app exporta; `null` se for outro JSON. O banco confere linha por linha. */
export function parseBackup(text: string): Backup | null {
  let file: unknown;
  try {
    file = JSON.parse(text);
  } catch {
    return null;
  }
  if (!isObject(file) || file.app !== 'MyFinance' || file.version !== 1 || !isObject(file.data))
    return null;
  const { data } = file;
  const count = (table: string) => (Array.isArray(data[table]) ? data[table].length : 0);
  const day = String(file.exported_at ?? '').slice(0, 10);
  return {
    day: /^\d{4}-\d{2}-\d{2}$/.test(day) ? day : '',
    counts: {
      transactions: count('transactions'),
      recurring: count('recurring_items'),
      goals: count('savings_goals'),
      budgets: count('budgets'),
      closings: count('month_closings'),
    },
    data: data as Json,
  };
}
