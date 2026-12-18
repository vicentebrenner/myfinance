import { expect, it } from 'vitest';
import { createTestUser } from './helpers';

it('user B cannot see or mark user A alerts', async () => {
  const a = await createTestUser(`a-${crypto.randomUUID()}@test.local`);
  const b = await createTestUser(`b-${crypto.randomUUID()}@test.local`);
  const goal = crypto.randomUUID();
  const key = `goal_reached:${goal}`;

  const created = await a.from('savings_goals').insert({ id: goal, name: 'A', target_cents: 100 });
  expect(created.error).toBeNull();
  const deposit = await a.rpc('goal_deposit', {
    p_id: crypto.randomUUID(),
    p_goal: goal,
    p_amount_cents: 100,
    p_on: '2026-01-10',
  });
  expect(deposit.error).toBeNull();

  expect((await a.rpc('notifications')).data?.map((n) => n.key)).toContain(key);
  expect((await b.rpc('notifications')).data).toEqual([]);

  expect((await b.rpc('mark_notifications_read', { p_keys: [key] })).error).toBeNull();
  expect((await b.from('notification_reads').select('key')).data).toEqual([]);

  expect((await a.rpc('mark_notifications_read', { p_keys: [key] })).error).toBeNull();
  expect((await a.rpc('notifications')).data?.map((n) => n.key)).not.toContain(key);
  expect((await b.from('notification_reads').select('key')).data).toEqual([]);
});
