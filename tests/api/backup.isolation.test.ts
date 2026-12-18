import { expect, it } from 'vitest';
import { createTestUser } from './helpers';

it('a backup of user A restored by user B makes copies and leaves A untouched', async () => {
  const a = await createTestUser(`a-${crypto.randomUUID()}@test.local`);
  const b = await createTestUser(`b-${crypto.randomUUID()}@test.local`);
  const id = crypto.randomUUID();
  const row = { id, kind: 'income', amount_cents: 100, occurred_on: '2026-12-01' };
  expect((await a.from('transactions').insert(row)).error).toBeNull();

  const restored = await b.rpc('restore_backup', {
    p_data: { transactions: [{ ...row, amount_cents: 999 }] },
  });
  expect(restored.error).toBeNull();
  const ofB = (await b.from('transactions').select('id, amount_cents')).data!;
  expect(ofB).toHaveLength(1);
  expect(ofB[0]!.id).not.toBe(id);
  expect((await a.from('transactions').select('id, amount_cents')).data).toEqual([
    { id, amount_cents: 100 },
  ]);
});

it('restores 20,000 transactions in one request', async () => {
  const user = await createTestUser(`big-${crypto.randomUUID()}@test.local`);
  const transactions = Array.from({ length: 20_000 }, (_, i) => ({
    id: crypto.randomUUID(),
    kind: 'income',
    amount_cents: i + 1,
    occurred_on: '2026-12-01',
    description: 'Lançamento de um backup grande',
  }));
  const { data, error } = await user.rpc('restore_backup', { p_data: { transactions } });
  expect(error).toBeNull();
  expect(data).toMatchObject({ transactions: 20_000 });
}, 30_000);
