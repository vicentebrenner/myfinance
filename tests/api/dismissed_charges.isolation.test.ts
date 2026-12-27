import { expect, it } from 'vitest';
import { createTestUser } from './helpers';

it('each account keeps its own dismissed charges', async () => {
  const a = await createTestUser(`a-${crypto.randomUUID()}@test.local`);
  const b = await createTestUser(`b-${crypto.randomUUID()}@test.local`);
  const save = (db: typeof a) =>
    db
      .from('dismissed_charges')
      .upsert({ key: 'netflix' }, { onConflict: 'user_id,key', ignoreDuplicates: true });

  expect((await save(a)).error).toBeNull();
  expect((await save(a)).error).toBeNull();
  expect((await a.from('dismissed_charges').select('key')).data).toEqual([{ key: 'netflix' }]);
  expect((await b.from('dismissed_charges').select('key')).data).toEqual([]);

  expect((await b.from('dismissed_charges').delete().eq('key', 'netflix')).error).toBeNull();
  expect((await a.from('dismissed_charges').select('key')).data).toHaveLength(1);
  expect((await a.from('dismissed_charges').delete().eq('key', 'netflix')).error).toBeNull();
  expect((await a.from('dismissed_charges').select('key')).data).toEqual([]);
});
