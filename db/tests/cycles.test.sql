begin;
select plan(36);

insert into neon_auth."user" (id, email) values
  ('00000000-0000-0000-0000-0000000000c1', 'c1@test.local'),
  ('00000000-0000-0000-0000-0000000000c2', 'c2@test.local');

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000c1","role":"authenticated"}';
create temp table cat as select id from public.categories where name = 'Contas';

-- IPVA em 6 vezes a partir de janeiro; água a cada 2 meses; décimo terceiro.
select public.create_recurring_item('00000000-0000-0000-0000-00000000c101', 'expense', 'cycle', 'IPVA',
  '2030-01-01', 20000, (select id from cat), 20::smallint, null, 6::smallint, 12::smallint);
select public.create_recurring_item('00000000-0000-0000-0000-00000000c102', 'expense', 'cycle', 'Água',
  '2030-02-01', 9000, (select id from cat), 5::smallint, null, 1::smallint, 2::smallint);
select public.create_recurring_item('00000000-0000-0000-0000-00000000c103', 'income', 'cycle', 'Décimo terceiro',
  '2030-11-01', 150000, null, null, null, 2::smallint, 12::smallint);

create function pg_temp.months(p_item text) returns text language sql as $$
  select string_agg(to_char(m, 'YYMM'), ' ' order by m)
  from generate_series(date '2029-12-01', date '2031-12-01', interval '1 month') m
  where public.recurring_month_amount(('00000000-0000-0000-0000-00000000' || p_item)::uuid, m::date) is not null
$$;
create function pg_temp.ipva(p_month date, p_today date default null) returns setof record language sql as $$
  select r.installment_number, r.installments_total, r.estimated, r.cycle_start, r.status
  from public.recurring_status(p_month, p_today) r where r.name = 'IPVA'
$$;

select is(pg_temp.months('c101'), '3001 3002 3003 3004 3005 3006 3101 3102 3103 3104 3105 3106', 'six months, every year');
select is(pg_temp.months('c102'), '3002 3004 3006 3008 3010 3012 3102 3104 3106 3108 3110 3112', 'every other month');
select is(pg_temp.months('c103'), '3011 3012 3111 3112', 'crosses the year end');
select results_eq($$ select * from pg_temp.ipva('2030-02-01') as t(a int, b smallint, c boolean, d date, e text) $$,
  $$ values (2, 6::smallint, false, date '2030-01-01', 'pending') $$, 'installment 2 of 6');
select is((select count(*) from public.recurring_status('2030-07-01') where name = 'IPVA')::int, 0, 'gone in July');
select results_eq($$ select * from pg_temp.ipva('2031-01-01') as t(a int, b smallint, c boolean, d date, e text) $$,
  $$ values (1, 6::smallint, true, date '2031-01-01', 'pending') $$, 'next year starts over, estimated');
select is((select fixed_cents from public.month_summary('2030-02-01')), 29000::bigint, 'counts in the month');
select is((select fixed_cents from public.month_summary('2030-07-01')), 0::bigint, 'does not count out of season');
select is((select income_cents from public.month_summary('2030-12-01')), 150000::bigint, 'yearly income counts');
select is((select array_agg(fixed_cents) from public.forecast(4, '2030-10-10')),
  array[0, 9000, 20000, 29000]::bigint[], 'the forecast already shows next year');
select is((select total_cents from public.recurring_commitments('2030-01-01', '2030-12-01') where name = 'IPVA'),
  120000::bigint, 'committed in the year');
select is((select count(*) from public.recurring_commitments('2030-07-01', '2030-12-01') where name = 'IPVA')::int, 0,
  'nothing committed out of season');
select is((select estimated from public.recurring_status('2030-04-01') where name = 'Água'), false,
  'only a yearly bill is estimated');

select throws_ok($$ select public.mark_paid('00000000-0000-0000-0000-00000000c101', '2030-07-01', '2030-07-01') $$,
  '22023', null, 'cannot pay out of season');
select throws_ok($$ select public.set_recurring_amount('00000000-0000-0000-0000-00000000c101', '2030-07-01', 1, 'this_month') $$,
  '22023', null, 'cannot change out of season');

-- Aviso no mês anterior.
select is((select key || ' ' || amount_cents from public.notifications('2030-12-10') where kind = 'yearly'),
  'yearly:00000000-0000-0000-0000-00000000c101:2031-01 20000', 'warns the month before');
select is((select count(*) from public.notifications('2030-11-30') where kind = 'yearly')::int, 0, 'not earlier');
select is((select count(*) from public.notifications('2029-12-10') where kind = 'yearly')::int, 0, 'not before the first year');
select is((select count(*) from public.notifications('2031-01-02') where kind = 'yearly')::int, 0, 'not after it starts');
select is((select count(*) from jsonb_array_elements(private.my_alerts('2030-12-10')) a where a ->> 'kind' = 'yearly')::int, 1,
  'goes to the phone too');

-- Confirmar o ano novo: valor e número de vezes.
select public.mark_paid('00000000-0000-0000-0000-00000000c101', '2030-06-01', '2030-06-20');
select lives_ok($$ select public.update_recurring_item('00000000-0000-0000-0000-00000000c101', 'IPVA',
  (select id from cat), 20::smallint, '2031-01-01', 110000, 'from_now', 1::smallint) $$, 'cash next year');
select is(pg_temp.months('c101'), '3001 3002 3003 3004 3005 3006 3101', 'the year before does not change');
select is(public.recurring_month_amount('00000000-0000-0000-0000-00000000c101', '2030-06-01'), 20000::bigint, 'nor its amount');
select is((select estimated from public.recurring_status('2031-01-01') where name = 'IPVA'), false, 'confirmed');
select is((select count(*) from public.notifications('2030-12-10') where kind = 'yearly')::int, 0, 'the warning goes away');
select is((select estimated from public.recurring_status('2032-01-01') where name = 'IPVA'), true, 'the year after asks again');

-- Reajuste no meio do ano mantém o número de vezes.
select public.set_recurring_amount('00000000-0000-0000-0000-00000000c101', '2030-03-01', 21000, 'from_now');
select is(pg_temp.months('c101'), '3001 3002 3003 3004 3005 3006 3101 3102 3103 3104 3105 3106', 'keeps the installments');
select throws_ok($$ select public.set_recurring_installments('00000000-0000-0000-0000-00000000c101', '2030-02-01', 5::smallint) $$,
  'P0001', 'paid_installments', 'a paid month cannot disappear');
select lives_ok($$ select public.set_recurring_installments('00000000-0000-0000-0000-00000000c101', '2030-05-01', 7::smallint) $$,
  'more installments from the middle');
select is(public.recurring_month_amount('00000000-0000-0000-0000-00000000c101', '2030-07-01'), 21000::bigint, 'the new month uses the current amount');

select public.end_recurring_item('00000000-0000-0000-0000-00000000c102', '2030-06-01');
select is(pg_temp.months('c102'), '3002 3004 3006', 'can be ended');

select throws_ok($$ select public.create_recurring_item('00000000-0000-0000-0000-00000000c104', 'expense', 'cycle', 'X',
  '2030-01-01', 1, (select id from cat), null, null, 3::smallint, 2::smallint) $$, '22023', null, 'more payments than months');
select throws_ok($$ select public.create_recurring_item('00000000-0000-0000-0000-00000000c105', 'expense', 'open_ended', 'X',
  '2030-01-01', 1, (select id from cat), null, null, null, 2::smallint) $$, '23514', null, 'only a cycle has a period');

-- Backup: outra conta recebe a mesma repetição.
select set_config('test.backup', jsonb_build_object(
  'categories', (select jsonb_agg(c) from public.categories c),
  'recurring_items', (select jsonb_agg(i) from public.recurring_items i),
  'recurring_amounts', (select jsonb_agg(a) from public.recurring_amounts a))::text, true);
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000c2","role":"authenticated"}';
select throws_ok($$ select public.set_recurring_installments('00000000-0000-0000-0000-00000000c101', '2030-01-01', 6::smallint) $$,
  'P0002', null, 'cannot change another account');
select lives_ok($$ select public.restore_backup(current_setting('test.backup')::jsonb) $$, 'restores');
select is((select string_agg(every_months || ' ' || installments_total, ',' order by name)
  from public.recurring_status('2030-12-01')) , '12 2', 'the cycle comes back');

select * from finish();
rollback;
