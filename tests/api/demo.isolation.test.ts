import { expect, it } from 'vitest';
import { createDemoUser, createTestUser } from './helpers';

it('anonymous demo sees only its own fictional data', async () => {
  const a = await createTestUser(`a-${crypto.randomUUID()}@test.local`);
  const aCat = (await a.from('categories').select('id').eq('name', 'Mercado').single()).data!.id;
  const own = await a.from('transactions').insert({
    id: crypto.randomUUID(),
    kind: 'expense',
    amount_cents: 1234,
    category_id: aCat,
    occurred_on: '2027-01-10',
  });
  expect(own.error).toBeNull();

  const demo = await createDemoUser();
  expect((await demo.rpc('seed_demo_data')).error).toBeNull();

  const rows = (await demo.from('transactions').select('user_id')).data!;
  expect(rows.length).toBeGreaterThan(0);
  expect(new Set(rows.map((r) => r.user_id))).toEqual(new Set([demo.userId]));

  const cleanup = await demo.rpc('cleanup_demo_users', { p_secret: '' });
  expect(cleanup.error).not.toBeNull();
});

it('a real account cannot run the demo seed', async () => {
  const real = await createTestUser(`r-${crypto.randomUUID()}@test.local`);
  expect((await real.rpc('seed_demo_data')).error?.message).toBe('not_anonymous');
  expect((await real.from('transactions').select('id')).data).toEqual([]);
});

it('two seeds at the same time create the data only once', async () => {
  const demo = await createDemoUser();
  const results = await Promise.all([demo.rpc('seed_demo_data'), demo.rpc('seed_demo_data')]);
  expect(results.map((r) => r.error)).toEqual([null, null]);
  const items = await demo.from('recurring_items').select('id');
  expect(items.data).toHaveLength(6);
});

it('the seed date cannot be chosen through the API', async () => {
  const demo = await createDemoUser();
  const old = await demo.rpc('seed_demo_data', { p_today: '2020-01-01' } as never);
  expect(old.error).not.toBeNull();
  const hidden = await demo.schema('private' as never).rpc(
    'seed_demo_data_at' as never,
    {
      p_today: '2020-01-01',
    } as never,
  );
  expect(hidden.error).not.toBeNull();
  expect((await demo.from('transactions').select('id')).data).toEqual([]);
});

it('parallel inserts at the demo limit do not go past it', async () => {
  const demo = await createDemoUser();
  const row = () => ({
    id: crypto.randomUUID(),
    kind: 'income' as const,
    amount_cents: 100,
    occurred_on: '2027-01-10',
  });
  const filled = await demo.from('transactions').insert(Array.from({ length: 295 }, row));
  expect(filled.error).toBeNull();
  await Promise.all(Array.from({ length: 10 }, () => demo.from('transactions').insert(row())));
  const { count } = await demo.from('transactions').select('id', { count: 'exact', head: true });
  expect(count).toBe(300);
});
