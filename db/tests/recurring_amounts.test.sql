begin;
select plan(17);

insert into neon_auth."user" (id, email) values ('00000000-0000-0000-0000-0000000000f1', 'f1@test.local');
select set_config('test.cat', (select id::text from public.categories
  where user_id = '00000000-0000-0000-0000-0000000000f1' and name = 'Contas'), true);

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000f1","role":"authenticated"}';

select public.create_recurring_item('00000000-0000-0000-0000-0000000f1f01', 'expense', 'open_ended', 'Aluguel', '2027-01-01', 10000, current_setting('test.cat')::uuid, null, null, null);

create function pg_temp.amounts(p_item uuid, p_months text[]) returns bigint[] language sql as $$
  select array_agg(public.recurring_month_amount(p_item, m::date) order by ord)
  from unnest(p_months) with ordinality as t(m, ord)
$$;

-- Cenário 1: "daqui pra frente" não muda os meses anteriores.
select lives_ok($$ select public.set_recurring_amount('00000000-0000-0000-0000-0000000f1f01', '2027-04-01', 12000, 'from_now') $$,
  'from April on');
select is(pg_temp.amounts('00000000-0000-0000-0000-0000000f1f01', array['2027-01-01','2027-03-01','2027-04-01','2027-12-01']),
  array[10000,10000,12000,12000]::bigint[], 'January to March keep the old value');
select lives_ok($$ select public.set_recurring_amount('00000000-0000-0000-0000-0000000f1f01', '2027-02-01', 11000, 'from_now') $$,
  'from February on');
select is(pg_temp.amounts('00000000-0000-0000-0000-0000000f1f01', array['2027-01-01','2027-02-01','2027-04-01','2027-12-01']),
  array[10000,11000,11000,11000]::bigint[], 'the later version is replaced, January stays');

-- Cenário 2: "só este mês" com 0 (férias).
select lives_ok($$ select public.set_recurring_amount('00000000-0000-0000-0000-0000000f1f01', '2027-07-01', 0, 'this_month') $$,
  'zero only in July');
select is(pg_temp.amounts('00000000-0000-0000-0000-0000000f1f01', array['2027-07-01','2027-08-01']),
  array[0,11000]::bigint[], 'July is zero, August is back');

select public.create_recurring_item('00000000-0000-0000-0000-0000000f1f02', 'expense', 'installment', 'Notebook', '2027-01-01', 5000, current_setting('test.cat')::uuid, null, null, 10::smallint);
select throws_ok($$ select public.set_recurring_amount('00000000-0000-0000-0000-0000000f1f02', '2027-02-01', 4000, 'from_now') $$,
  '22023', null, 'installment has a single version');
select lives_ok($$ select public.set_recurring_amount('00000000-0000-0000-0000-0000000f1f02', '2027-02-01', 4000, 'this_month') $$,
  'installment accepts a one-month adjustment');
select is(pg_temp.amounts('00000000-0000-0000-0000-0000000f1f02', array['2027-02-01','2027-03-01']),
  array[4000,5000]::bigint[], 'only February changed');

select throws_ok($$ select public.set_recurring_amount('00000000-0000-0000-0000-0000000f1f01', '2026-12-01', 1, 'from_now') $$,
  '22023', null, 'month before the start');
select throws_ok($$ select public.set_recurring_amount('00000000-0000-0000-0000-0000000f1f01', '2027-02-01', 1, 'x') $$,
  '22023', null, 'unknown scope');
select throws_ok($$ select public.set_recurring_amount('00000000-0000-0000-0000-0000000f1f01', '2027-02-01', 0, 'from_now') $$,
  '23514', null, 'a version cannot be zero');

-- Cenário 3 (fim): parcelado termina no mês certo e pode ser quitado antes.
select is(pg_temp.amounts('00000000-0000-0000-0000-0000000f1f02', array['2027-10-01','2027-11-01']),
  array[5000,null]::bigint[], 'installment ends in October');
select lives_ok($$ select public.end_recurring_item('00000000-0000-0000-0000-0000000f1f02', '2027-06-01') $$, 'paid off early');
select is(public.recurring_month_amount('00000000-0000-0000-0000-0000000f1f02', '2027-07-01'), null, 'gone after June');
select is(public.recurring_month_amount('00000000-0000-0000-0000-0000000f1f02', '2027-06-01'), 5000::bigint, 'June still counts');
select throws_ok($$ select public.end_recurring_item('00000000-0000-0000-0000-0000000f1f02', '2027-11-01') $$,
  '22023', null, 'cannot end an installment after its last month');

select * from finish();
rollback;
