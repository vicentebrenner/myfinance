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
