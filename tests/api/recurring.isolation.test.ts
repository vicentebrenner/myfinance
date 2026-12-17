import { expect, it } from 'vitest';
import { createTestUser } from './helpers';

it('same id sent twice creates one recurring item, and user B cannot touch user A items', async () => {
  const a = await createTestUser(`a-${crypto.randomUUID()}@test.local`);
  const b = await createTestUser(`b-${crypto.randomUUID()}@test.local`);
  const aCat = (await a.from('categories').select('id').eq('name', 'Contas').single()).data!.id;
  const id = crypto.randomUUID();

  const args = {
    p_id: id,
    p_kind: 'expense',
    p_schedule: 'open_ended',
    p_name: 'Internet',
    p_category_id: aCat,
    p_due_day: 10,
    p_start_month: '2027-01-01',
    p_amount_cents: 9990,
  };
  for (let i = 0; i < 2; i++) {
    const sent = await a.rpc('create_recurring_item', args);
    expect(sent.error).toBeNull();
  }
  expect((await a.from('recurring_items').select('id')).data).toHaveLength(1);
  expect((await a.from('recurring_amounts').select('id')).data).toHaveLength(1);

  expect((await b.from('recurring_items').select('*').eq('id', id)).data).toEqual([]);
  expect((await b.from('recurring_amounts').select('*').eq('item_id', id)).data).toEqual([]);
  expect((await b.from('recurring_overrides').select('*').eq('item_id', id)).data).toEqual([]);
  const rename = await b.from('recurring_items').update({ name: 'x' }).eq('id', id).select();
  expect(rename.data).toEqual([]);
  const del = await b.from('recurring_items').delete().eq('id', id).select();
  expect(del.data).toEqual([]);

  const amount = await b.rpc('set_recurring_amount', {
    p_item: id,
    p_month: '2027-02-01',
    p_amount_cents: 1,
    p_scope: 'from_now',
  });
  expect(amount.error).not.toBeNull();
  const end = await b.rpc('end_recurring_item', { p_item: id, p_last_month: '2027-01-01' });
  expect(end.error).not.toBeNull();
  const foreignCat = await b.rpc('create_recurring_item', { ...args, p_id: crypto.randomUUID() });
  expect(foreignCat.error).not.toBeNull();

  const paid = await a.rpc('mark_paid', {
    p_item: id,
    p_month: '2027-01-01',
    p_paid_on: '2027-01-10',
  });
  expect(paid.error).toBeNull();
  const unmark = await b.from('recurring_payments').delete().eq('item_id', id).select();
  expect(unmark.data).toEqual([]);
  const foreignPay = await b.rpc('mark_paid', {
    p_item: id,
    p_month: '2027-02-01',
    p_paid_on: '2027-02-10',
  });
  expect(foreignPay.error).not.toBeNull();
  const foreignStatus = await b.rpc('recurring_status', { p_month: '2027-01-01' });
  expect(foreignStatus.error).toBeNull();
  expect(foreignStatus.data).toEqual([]);
  const status = await a.rpc('recurring_status', { p_month: '2027-01-01' });
  expect(status.data?.[0]).toMatchObject({
    status: 'paid',
    paid_on: '2027-01-10',
    amount_cents: 9990,
  });

  const own = await a.from('recurring_items').select('name, end_month').eq('id', id).single();
  expect(own.data).toEqual({ name: 'Internet', end_month: null });
  const value = await a.rpc('recurring_month_amount', { p_item: id, p_month: '2027-02-01' });
  expect(value.data).toBe(9990);
});
