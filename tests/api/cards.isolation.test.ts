import { expect, it } from 'vitest';
import { createTestUser } from './helpers';

it('user B cannot read, change, pay or use the card of user A', async () => {
  const a = await createTestUser(`a-${crypto.randomUUID()}@test.local`);
  const b = await createTestUser(`b-${crypto.randomUUID()}@test.local`);
  const id = crypto.randomUUID();
  const made = await a.from('cards').insert({ id, name: 'Azul', closing_day: 25, due_day: 5 });
  expect(made.error).toBeNull();
  const payment = { card_id: id, month: '2027-01-01', paid_on: '2027-02-05', amount_cents: 100 };
  expect((await a.from('card_payments').insert(payment)).error).toBeNull();

  expect((await b.from('cards').select('*')).data).toEqual([]);
  expect((await b.from('card_payments').select('*')).data).toEqual([]);
  expect((await b.rpc('card_bills')).data).toEqual([]);
  expect((await b.from('cards').update({ name: 'x' }).eq('id', id).select()).data).toEqual([]);
  expect((await b.from('cards').delete().eq('id', id).select()).data).toEqual([]);
  expect((await b.from('card_payments').delete().eq('card_id', id).select()).data).toEqual([]);
  const pay = await b.from('card_payments').insert({ ...payment, month: '2027-02-01' });
  expect(pay.error?.code).toBe('23503');
  const buy = await b.from('transactions').insert({
    id: crypto.randomUUID(),
    kind: 'income',
    amount_cents: 1,
    occurred_on: '2027-01-01',
    card_id: id,
  });
  expect(buy.error?.code).toBe('23503');
  expect((await a.from('cards').select('name')).data).toEqual([{ name: 'Azul' }]);
});
