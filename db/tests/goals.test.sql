begin;
select plan(39);

insert into neon_auth."user" (id, email) values
  ('00000000-0000-0000-0000-0000000000d1', 'd1@test.local'),
  ('00000000-0000-0000-0000-0000000000d2', 'd2@test.local');
insert into neon_auth."user" (id, email) values ('00000000-0000-0000-0000-0000000000d3', 'd3@demo.invalid');
insert into private.demo_users (user_id) values ('00000000-0000-0000-0000-0000000000d3');

select ok((select relrowsecurity from pg_class where oid = 'public.savings_movements'::regclass), 'RLS enabled');

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000d1","role":"authenticated"}';

insert into public.savings_goals (id, name, target_cents) values
  ('00000000-0000-0000-0000-00000000a001', 'Reserva', 100000),
  ('00000000-0000-0000-0000-00000000a002', 'Vazia', 5000);
insert into public.transactions (id, kind, amount_cents, occurred_on)
  values (gen_random_uuid(), 'income', 500000, '2027-01-10');

-- Cenário 8: guardar é transferência para reserva, não gasto.
select lives_ok($$ select public.goal_deposit('00000000-0000-0000-0000-00000000b001',
  '00000000-0000-0000-0000-00000000a001', 50000, '2027-01-15') $$, 'deposit');
select lives_ok($$ select public.goal_deposit('00000000-0000-0000-0000-00000000b001',
  '00000000-0000-0000-0000-00000000a001', 50000, '2027-01-15') $$, 'same id again');
select is((select count(*) from public.savings_movements)::int, 1, 'same id creates one movement');
select is((select saved_cents from public.month_summary('2027-01-01')), 50000::bigint, 'G in january');
select is((select variable_cents from public.month_summary('2027-01-01')), 0::bigint, 'deposit is not spending');
select is((select realized_cents from public.month_summary('2027-01-01')), 450000::bigint, 'realized = R − G');
select is((select forecast_cents from public.month_summary('2027-01-01')), 450000::bigint, 'forecast = R − G');
select lives_ok($$ select public.goal_withdraw('00000000-0000-0000-0000-00000000b002',
  '00000000-0000-0000-0000-00000000a001', 20000, '2027-02-03') $$, 'withdraw');
select is((select withdrawn_cents from public.month_summary('2027-02-01')), 20000::bigint, 'S in february');
select is((select realized_cents from public.month_summary('2027-02-01')), 20000::bigint, 'withdrawal goes back to the month');
select is((select balance_cents from public.goal_balances where name = 'Reserva'), 30000::bigint, 'balance 500 − 200');
select ok(not exists (select 1 from public.budget_status('2027-01-01') where spent_cents > 0), 'no category spent');

-- Cenário 9: o saldo nunca fica negativo.
select throws_ok($$ select public.goal_withdraw(gen_random_uuid(), '00000000-0000-0000-0000-00000000a001',
  30001, '2027-02-04') $$, 'P0001', 'goal_insufficient', 'withdraw more than the balance');
select lives_ok($$ select public.goal_withdraw('00000000-0000-0000-0000-00000000b003',
  '00000000-0000-0000-0000-00000000a001', 30000, '2027-02-04') $$, 'withdraw exactly the balance');
select throws_ok($$ select public.delete_goal_movement('00000000-0000-0000-0000-00000000b001') $$,
  'P0001', 'goal_negative', 'deleting the deposit would go negative');
select lives_ok($$ select public.delete_goal_movement('00000000-0000-0000-0000-00000000b003') $$,
  'deleting a withdrawal');
select lives_ok($$ select public.goal_withdraw('00000000-0000-0000-0000-00000000b003',
  '00000000-0000-0000-0000-00000000a001', 30000, '2027-02-04') $$, 'undo recreates the same id');
select throws_ok($$ insert into public.savings_movements (id, goal_id, kind, amount_cents, occurred_on)
  values (gen_random_uuid(), '00000000-0000-0000-0000-00000000a001', 'deposit', 1, '2027-01-01') $$,
  '42501', null, 'movements only through functions');

-- Quanto guardar por mês: alvo 1.000,00, saldo 0, prazo daqui a 2 meses → 3 meses, para cima no centavo.
insert into public.savings_goals (id, name, target_cents, deadline_month) values
  ('00000000-0000-0000-0000-00000000a003', 'Prazo', 100001,
   (date_trunc('month', public.today_sp()) + interval '2 months')::date);
select is((select monthly_cents from public.goal_balances where name = 'Prazo'), 33334::bigint,
  'monthly rounds up');
select is((select monthly_cents from public.goal_balances where name = 'Reserva'), null::bigint,
  'no deadline, no monthly');

-- Guardou no mês atual: o resto se divide só pelos meses seguintes, para mais ou para menos.
insert into public.savings_goals (id, name, target_cents, deadline_month) values
  ('00000000-0000-0000-0000-00000000a004', 'Dez meses', 100000,
   (date_trunc('month', public.today_sp()) + interval '9 months')::date),
  ('00000000-0000-0000-0000-00000000a005', 'Este mês', 100000, date_trunc('month', public.today_sp())::date);
select is((select monthly_cents from public.goal_balances where name = 'Dez meses'), 10000::bigint, '1000 in 10 months');
do $$ begin perform public.goal_deposit('00000000-0000-0000-0000-00000000b011',
  '00000000-0000-0000-0000-00000000a004', 5000, public.today_sp()); end $$;
select results_eq($$ select monthly_cents, saved_this_month from public.goal_balances where name = 'Dez meses' $$,
  $$ values (10556::bigint, true) $$, 'saved less: 950 in 9 months');
do $$ begin perform public.goal_deposit('00000000-0000-0000-0000-00000000b012',
  '00000000-0000-0000-0000-00000000a004', 14000, public.today_sp()); end $$;
select is((select monthly_cents from public.goal_balances where name = 'Dez meses'), 9000::bigint,
  'saved more: 810 in 9 months');
do $$ begin
  perform public.goal_withdraw('00000000-0000-0000-0000-00000000b013',
    '00000000-0000-0000-0000-00000000a004', 19000, public.today_sp());
end $$;
select results_eq($$ select monthly_cents, saved_this_month from public.goal_balances where name = 'Dez meses' $$,
  $$ values (10000::bigint, false) $$, 'took everything back: this month counts again');
do $$ begin
  perform public.goal_deposit('00000000-0000-0000-0000-00000000b014', '00000000-0000-0000-0000-00000000a004',
    10000, (date_trunc('month', public.today_sp()) - interval '1 day')::date);
  perform public.goal_deposit('00000000-0000-0000-0000-00000000b015', '00000000-0000-0000-0000-00000000a005',
    5000, public.today_sp());
end $$;
select is((select monthly_cents from public.goal_balances where name = 'Dez meses'), 9000::bigint,
  'money from past months keeps this month open');
select is((select monthly_cents from public.goal_balances where name = 'Este mês'), 95000::bigint,
  'last month: all that is missing');

-- Remover e encerrar.
select throws_ok($$ delete from public.savings_goals where id = '00000000-0000-0000-0000-00000000a001' $$,
  '23503', null, 'goal with movements is not deleted');
delete from public.savings_goals where id = '00000000-0000-0000-0000-00000000a002';
select is((select count(*) from public.savings_goals where name = 'Vazia')::int, 0, 'empty goal deleted');
select lives_ok($$ select public.goal_deposit(gen_random_uuid(), '00000000-0000-0000-0000-00000000a001',
  35000, '2027-03-01') $$, 'deposit again');
select lives_ok($$ select public.close_goal('00000000-0000-0000-0000-00000000a001') $$, 'close');
select is((select balance_cents from public.goal_balances where name = 'Reserva'), 0::bigint,
  'closing withdraws the balance');
select ok(exists (select 1 from public.savings_movements where goal_id = '00000000-0000-0000-0000-00000000a001'
  and kind = 'withdrawal' and amount_cents = 35000 and occurred_on = public.today_sp()), 'withdrawal today');
select ok((select archived_at is not null from public.savings_goals where name = 'Reserva'), 'archived');
select throws_ok($$ select public.goal_deposit(gen_random_uuid(), '00000000-0000-0000-0000-00000000a001',
  1, '2027-03-01') $$, 'P0001', 'goal_archived', 'no deposit in a closed goal');

-- Isolamento.
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000d2","role":"authenticated"}';
select is((select count(*) from public.goal_balances)::int, 0, 'B sees no goals of A');
select throws_ok($$ select public.goal_deposit(gen_random_uuid(), '00000000-0000-0000-0000-00000000a003',
  1, '2027-03-01') $$, 'P0002', null, 'B cannot deposit in a goal of A');

-- Demonstração: até 10 caixinhas.
set local request.jwt.claims =
  '{"sub":"00000000-0000-0000-0000-0000000000d3","role":"authenticated","is_anonymous":true}';
select private.seed_demo_goals_at('2027-03-20');
select is((select count(*) from public.goal_balances where balance_cents > 0)::int, 2, 'demo seed has 2 goals with money');
insert into public.savings_goals (id, name, target_cents)
select gen_random_uuid(), 'Extra ' || n, 100 from generate_series(1, 8) n;
select throws_ok($$ insert into public.savings_goals (id, name, target_cents)
  values (gen_random_uuid(), 'Demais', 100) $$, 'P0001', 'demo_limit', 'demo has up to 10 goals');

select * from finish();
rollback;
