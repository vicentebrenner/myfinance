import { expect, it } from 'vitest';
import { createTestUser } from './helpers';

it('same id sent twice creates one transaction, and user B cannot touch user A rows', async () => {
  const a = await createTestUser(`a-${crypto.randomUUID()}@test.local`);
  const b = await createTestUser(`b-${crypto.randomUUID()}@test.local`);
  const aCat = (await a.from('categories').select('id').eq('name', 'Mercado').single()).data!.id;

  const row = {
    id: crypto.randomUUID(),
    kind: 'expense',
    amount_cents: 1250,
    category_id: aCat,
    occurred_on: '2027-01-10',
  };
  for (let i = 0; i < 2; i++) {
    const sent = await a
      .from('transactions')
      .upsert(row, { onConflict: 'id', ignoreDuplicates: true });
    expect(sent.error).toBeNull();
  }
  expect((await a.from('transactions').select('id')).data).toHaveLength(1);

  expect((await b.from('transactions').select('*').eq('id', row.id)).data).toEqual([]);
  const edit = await b.from('transactions').update({ amount_cents: 1 }).eq('id', row.id).select();
  expect(edit.data).toEqual([]);
  const del = await b.from('transactions').delete().eq('id', row.id).select();
  expect(del.data).toEqual([]);

  await b.from('transactions').upsert(
    { ...row, kind: 'income', category_id: null, amount_cents: 1 },
    {
      onConflict: 'id',
      ignoreDuplicates: true,
    },
  );
  const foreignCat = await b
    .from('transactions')
    .insert({ ...row, id: crypto.randomUUID(), category_id: aCat });
  expect(foreignCat.error).not.toBeNull();

  const listed = await b.rpc('list_transactions', { p_from: '2027-01-01', p_to: '2027-01-31' });
  expect(listed.error).toBeNull();
  expect(listed.data).toEqual([]);

  const own = await a.from('transactions').select('amount_cents, kind').eq('id', row.id).single();
  expect(own.data).toEqual({ amount_cents: 1250, kind: 'expense' });
});
