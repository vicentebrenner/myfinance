import { expect, it } from 'vitest';
import { createTestUser } from './helpers';

it('user B cannot read, delete, set or copy user A budgets', async () => {
  const a = await createTestUser(`a-${crypto.randomUUID()}@test.local`);
  const b = await createTestUser(`b-${crypto.randomUUID()}@test.local`);
  const aCat = (await a.from('categories').select('id').eq('name', 'Mercado').single()).data!.id;

  const set = await a.rpc('set_budget', {
    p_category_id: aCat,
    p_month: '2027-01-01',
    p_amount_cents: 50000,
  });
  expect(set.error).toBeNull();

  expect((await b.from('budgets').select('*')).data).toEqual([]);
  const del = await b.from('budgets').delete().eq('category_id', aCat).select();
  expect(del.data).toEqual([]);
  const foreign = await b.rpc('set_budget', {
    p_category_id: aCat,
    p_month: '2027-01-01',
    p_amount_cents: 1,
  });
  expect(foreign.error).not.toBeNull();
  const copied = await b.rpc('copy_budget', { p_from: '2027-01-01', p_to: '2027-02-01' });
  expect(copied.data).toBe(0);

  const own = await a.from('budgets').select('month, amount_cents');
  expect(own.data).toEqual([{ month: '2027-01-01', amount_cents: 50000 }]);
});
