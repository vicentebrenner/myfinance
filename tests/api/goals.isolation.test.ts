import { expect, it } from 'vitest';
import { createTestUser } from './helpers';

it('user B cannot read, change or move user A goals', async () => {
  const a = await createTestUser(`a-${crypto.randomUUID()}@test.local`);
  const b = await createTestUser(`b-${crypto.randomUUID()}@test.local`);
  const goal = crypto.randomUUID();

  expect(
    (await a.from('savings_goals').insert({ id: goal, name: 'Viagem', target_cents: 100000 }))
      .error,
  ).toBeNull();
  const deposit = await a.rpc('goal_deposit', {
    p_id: crypto.randomUUID(),
    p_goal: goal,
    p_amount_cents: 5000,
    p_on: '2027-01-10',
  });
  expect(deposit.error).toBeNull();

  expect((await b.from('goal_balances').select('*')).data).toEqual([]);
  expect((await b.from('savings_movements').select('*')).data).toEqual([]);
  const renamed = await b.from('savings_goals').update({ name: 'x' }).eq('id', goal).select();
  expect(renamed.data).toEqual([]);
  const foreign = await b.rpc('goal_withdraw', {
    p_id: crypto.randomUUID(),
    p_goal: goal,
    p_amount_cents: 1,
    p_on: '2027-01-10',
  });
  expect(foreign.error?.code).toBe('P0002');
  expect((await b.rpc('close_goal', { p_goal: goal })).error?.code).toBe('P0002');

  const direct = await a.from('savings_movements').insert({
    id: crypto.randomUUID(),
    goal_id: goal,
    kind: 'deposit',
    amount_cents: 1,
    occurred_on: '2027-01-10',
  });
  expect(direct.error).not.toBeNull();
  const own = await a.from('goal_balances').select('balance_cents').eq('id', goal).single();
  expect(own.data?.balance_cents).toBe(5000);
});
