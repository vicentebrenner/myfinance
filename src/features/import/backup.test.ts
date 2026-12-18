import { expect, it } from 'vitest';
import { parseBackup } from './backup';

it('reads the backup of the app and counts what it has', () => {
  const backup = parseBackup(
    JSON.stringify({
      app: 'MyFinance',
      version: 1,
      exported_at: '2026-12-18T12:00:00.000Z',
      data: { transactions: [{}, {}], savings_goals: [{}] },
    }),
  );
  expect(backup).toMatchObject({
    day: '2026-12-18',
    counts: { transactions: 2, recurring: 0, goals: 1, budgets: 0, closings: 0 },
  });
});

it.each([
  '',
  '{',
  '[]',
  '{"app":"Outro","version":1,"data":{}}',
  '{"app":"MyFinance","version":2,"data":{}}',
])('refuses %s', (text) => expect(parseBackup(text)).toBeNull());
