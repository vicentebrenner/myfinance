import { expect, it } from 'vitest';
import { createTestUser } from './helpers';

it('user B cannot read or change user A profile through the API', async () => {
  const a = await createTestUser(`a-${crypto.randomUUID()}@test.local`);
  const b = await createTestUser(`b-${crypto.randomUUID()}@test.local`);
  const aId = (await a.auth.getUser()).data.user!.id;

  const read = await b.from('profiles').select('*').eq('user_id', aId);
  expect(read.error).toBeNull();
  expect(read.data).toEqual([]);

  const upd = await b.from('profiles').update({ display_name: 'hack' }).eq('user_id', aId).select();
  expect(upd.error).toBeNull();
  expect(upd.data).toEqual([]);

  const own = await a.from('profiles').select('display_name').eq('user_id', aId).single();
  expect(own.data?.display_name).toBeNull();
});
