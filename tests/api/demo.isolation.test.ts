import { createClient } from '@supabase/supabase-js';
import { expect, it } from 'vitest';
import type { Database } from '../../src/types/database';
import { createTestUser } from './helpers';

function anonymousClient() {
  return createClient<Database>(
    process.env.VITE_SUPABASE_URL!,
    process.env.VITE_SUPABASE_ANON_KEY!,
    { auth: { persistSession: false } },
  );
}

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

  const demo = anonymousClient();
  const signIn = await demo.auth.signInAnonymously();
  expect(signIn.error).toBeNull();
  expect((await demo.rpc('seed_demo_data')).error).toBeNull();

  const rows = (await demo.from('transactions').select('user_id')).data!;
  expect(rows.length).toBeGreaterThan(0);
  expect(new Set(rows.map((r) => r.user_id))).toEqual(new Set([signIn.data.user!.id]));

  const cleanup = await demo.rpc('cleanup_anonymous_users');
  expect(cleanup.error).not.toBeNull();
});

it('a real account cannot run the demo seed', async () => {
  const real = await createTestUser(`r-${crypto.randomUUID()}@test.local`);
  expect((await real.rpc('seed_demo_data')).error?.message).toBe('not_anonymous');
  expect((await real.from('transactions').select('id')).data).toEqual([]);
});

it('the demo never becomes a real account', async () => {
  const demo = anonymousClient();
  expect((await demo.auth.signInAnonymously()).error).toBeNull();
  const changed = await demo.auth.updateUser({ email: `x-${crypto.randomUUID()}@test.local` });
  expect(changed.error).not.toBeNull();
  const changedPassword = await demo.auth.updateUser({ password: 'senha1234' });
  expect(changedPassword.error).not.toBeNull();
});

it('two seeds at the same time create the data only once', async () => {
  const demo = anonymousClient();
  expect((await demo.auth.signInAnonymously()).error).toBeNull();
  const results = await Promise.all([demo.rpc('seed_demo_data'), demo.rpc('seed_demo_data')]);
  expect(results.map((r) => r.error)).toEqual([null, null]);
  const items = await demo.from('recurring_items').select('id');
  expect(items.data).toHaveLength(6);
});

it('the seed date cannot be chosen through the API', async () => {
  const demo = anonymousClient();
  expect((await demo.auth.signInAnonymously()).error).toBeNull();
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
  const demo = anonymousClient();
  expect((await demo.auth.signInAnonymously()).error).toBeNull();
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
