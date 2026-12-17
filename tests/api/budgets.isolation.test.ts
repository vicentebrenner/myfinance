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

  const summary = await b.rpc('month_summary', { p_month: '2027-01-01' });
  expect(summary.data).toEqual([
    {
      income_cents: 0,
      fixed_cents: 0,
      variable_cents: 0,
      saved_cents: 0,
      withdrawn_cents: 0,
      realized_cents: 0,
      forecast_cents: 0,
    },
  ]);
  const status = await b.rpc('budget_status', { p_month: '2027-01-01' });
  expect(status.data?.some((row) => row.category_id === aCat)).toBe(false);
  expect(status.data?.every((row) => row.budget_cents === null)).toBe(true);

  const own = await a.from('budgets').select('month, amount_cents');
  expect(own.data).toEqual([{ month: '2027-01-01', amount_cents: 50000 }]);
});
