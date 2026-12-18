import { createClient } from '@supabase/supabase-js';
import { expect, it } from 'vitest';
import type { Database } from '../../src/types/database';
import { totp } from '../totp';
import { createTestUser } from './helpers';

it('with two-step on, the password alone reads and writes nothing through the API', async () => {
  const email = `mfa-${crypto.randomUUID()}@test.local`;
  const a = await createTestUser(email);
  const password = crypto.randomUUID();
  expect((await a.auth.updateUser({ password })).error).toBeNull();

  const enrolled = await a.auth.mfa.enroll({ factorType: 'totp' });
  if (enrolled.error || enrolled.data.type !== 'totp') throw enrolled.error;
  const { id: factorId, totp: key } = enrolled.data;
  // Cadastro pela metade não tranca a conta.
  expect((await a.from('categories').select('id')).error).toBeNull();
  const on = await a.auth.mfa.challengeAndVerify({ factorId, code: totp(key.secret) });
  expect(on.error).toBeNull();
  expect((await a.from('categories').select('id')).data?.length).toBeGreaterThan(0);

  const thief = createClient<Database>(
    process.env.VITE_SUPABASE_URL!,
    process.env.VITE_SUPABASE_ANON_KEY!,
    { auth: { persistSession: false } },
  );
  expect((await thief.auth.signInWithPassword({ email, password })).error).toBeNull();

  const read = await thief.from('categories').select('id');
  expect(read.error?.message).toBe('mfa_required');
  expect(read.data).toBeNull();
  const rpc = await thief.rpc('month_summary', { p_month: '2026-01-01' });
  expect(rpc.error?.message).toBe('mfa_required');
  expect((await thief.rpc('delete_my_account')).error?.message).toBe('mfa_required');
  expect((await thief.auth.updateUser({ password: 'outra1234' })).error).not.toBeNull();
  expect((await thief.auth.mfa.unenroll({ factorId })).error).not.toBeNull();

  const ok = await thief.auth.mfa.challengeAndVerify({ factorId, code: totp(key.secret) });
  expect(ok.error).toBeNull();
  expect((await thief.from('categories').select('id')).error).toBeNull();

  // A conta de outra pessoa, sem duas etapas, continua normal.
  const b = await createTestUser(`mfa-b-${crypto.randomUUID()}@test.local`);
  expect((await b.from('categories').select('id')).error).toBeNull();
});
