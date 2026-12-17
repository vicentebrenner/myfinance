import { expect, it } from 'vitest';
import { createTestUser } from './helpers';

it('user B cannot read, rename, archive or reorder user A categories', async () => {
  const a = await createTestUser(`a-${crypto.randomUUID()}@test.local`);
  const b = await createTestUser(`b-${crypto.randomUUID()}@test.local`);

  const own = await a.from('categories').select('id, sort_order').order('sort_order');
  expect(own.error).toBeNull();
  expect(own.data).toHaveLength(11);
  const target = own.data![0]!;

  const read = await b.from('categories').select('*').eq('id', target.id);
  expect(read.data).toEqual([]);

  const rename = await b.from('categories').update({ name: 'hack' }).eq('id', target.id).select();
  expect(rename.data).toEqual([]);

  const archive = await b
    .from('categories')
    .update({ archived_at: new Date().toISOString() })
    .eq('id', target.id)
    .select();
  expect(archive.data).toEqual([]);

  const reorder = await b.rpc('reorder_categories', { p_ids: [own.data![5]!.id, target.id] });
  expect(reorder.error).toBeNull();

  const after = await a
    .from('categories')
    .select('name, sort_order, archived_at')
    .eq('id', target.id)
    .single();
  expect(after.data).toEqual({ name: 'Assinaturas', sort_order: 1, archived_at: null });
});
