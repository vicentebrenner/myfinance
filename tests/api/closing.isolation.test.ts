import { expect, it } from 'vitest';
import { createTestUser } from './helpers';

it('user B cannot read, reopen or reuse user A closing', async () => {
  const a = await createTestUser(`a-${crypto.randomUUID()}@test.local`);
  const b = await createTestUser(`b-${crypto.randomUUID()}@test.local`);
  const mercado = (await a.from('categories').select('id').eq('name', 'Mercado').single()).data!.id;

  const closed = await a.rpc('close_month', {
    p_month: '2025-01-01',
    p_adjustments: [{ category_id: mercado, informed_total_cents: 5000 }],
  });
  expect(closed.error).toBeNull();

  expect((await b.from('month_closings').select('*')).data).toEqual([]);
  expect((await b.from('closing_adjustments').select('*')).data).toEqual([]);
  expect((await b.rpc('reopen_month', { p_month: '2025-01-01' })).error?.code).toBe('P0002');
  const foreign = await b.rpc('close_month', {
    p_month: '2025-01-01',
    p_adjustments: [{ category_id: mercado, informed_total_cents: 1 }],
  });
  expect(foreign.error?.code).toBe('23503');
  const direct = await a.from('closing_adjustments').delete().eq('category_id', mercado).select();
  expect(direct.error).not.toBeNull();

  const own = await a.rpc('month_spending', { p_month: '2025-01-01' });
  expect(own.data).toEqual([
    {
      category_id: mercado,
      launched_cents: 0,
      informed_cents: 5000,
      considered_cents: 5000,
      adjusted: true,
    },
  ]);
});
