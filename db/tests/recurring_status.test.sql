begin;
select plan(27);

insert into neon_auth."user" (id, email) values
  ('00000000-0000-0000-0000-0000000000a7', 'a7@test.local'),
  ('00000000-0000-0000-0000-0000000000b7', 'b7@test.local');
select set_config('test.cat', (select id::text from public.categories
  where user_id = '00000000-0000-0000-0000-0000000000a7' and name = 'Contas'), true);

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a7","role":"authenticated"}';

select public.create_recurring_item('00000000-0000-0000-0000-00000000a701', 'expense', 'open_ended', 'Internet',
  '2027-01-01', 10000, current_setting('test.cat')::uuid, 31::smallint);
select public.create_recurring_item('00000000-0000-0000-0000-00000000a702', 'expense', 'installment', 'Notebook',
  '2027-01-01', 5000, current_setting('test.cat')::uuid, p_installments_total => 10::smallint);
select public.create_recurring_item('00000000-0000-0000-0000-00000000a703', 'income', 'open_ended', 'Salário',
  '2027-01-01', 500000, p_due_day => 5::smallint);
select public.create_recurring_item('00000000-0000-0000-0000-00000000a704', 'expense', 'open_ended', 'Luz',
  '2027-01-01', 8000, current_setting('test.cat')::uuid, 9::smallint);


-- Cenário 3: parcela 3 de 10, termina em outubro.
select is((select installment_number from public.recurring_status('2027-03-01')
  where id = '00000000-0000-0000-0000-00000000a702'), 3, 'installment 3 of 10 in March');
select is((select end_month from public.recurring_status('2027-03-01')
  where id = '00000000-0000-0000-0000-00000000a702'), '2027-10-01'::date, 'ends in October');

-- Cenário 4: dia 31 em fevereiro vence no último dia; sem dia, também.
select is((select due_on from public.recurring_status('2027-02-01')
  where id = '00000000-0000-0000-0000-00000000a701'), '2027-02-28'::date, 'day 31 in February 2027');
select is((select due_on from public.recurring_status('2028-02-01')
  where id = '00000000-0000-0000-0000-00000000a701'), '2028-02-29'::date, 'day 31 in February 2028');
select is((select due_on from public.recurring_status('2027-03-01')
  where id = '00000000-0000-0000-0000-00000000a702'), '2027-03-31'::date, 'no due day means the last day');

-- Cenário 5: a virada do dia é em São Paulo.
select is(public.today_sp('2027-02-10 02:59:00+00'), '2027-02-09'::date, '23h59 in São Paulo is still the 9th');
select is(public.today_sp('2027-02-10 03:00:00+00'), '2027-02-10'::date, '00h00 in São Paulo is the 10th');
select is((select status from public.recurring_status('2027-02-01', '2027-02-09')
  where id = '00000000-0000-0000-0000-00000000a704'), 'pending', 'pending on the due day');
select is((select status from public.recurring_status('2027-02-01', '2027-02-10')
  where id = '00000000-0000-0000-0000-00000000a704'), 'late', 'late the day after');

select lives_ok($$ select public.mark_paid('00000000-0000-0000-0000-00000000a704', '2027-02-01', '2027-02-10') $$,
  'mark as paid');
select is((select status || ' ' || paid_on from public.recurring_status('2027-02-01', '2027-02-10')
  where id = '00000000-0000-0000-0000-00000000a704'), 'paid 2027-02-10', 'paid with the date');
select lives_ok($$ select public.mark_paid('00000000-0000-0000-0000-00000000a704', '2027-03-01', '2027-03-09', 8000) $$,
  'paid the planned value');
select is((select count(*) from public.recurring_overrides
  where item_id = '00000000-0000-0000-0000-00000000a704')::int, 0, 'same value creates no adjustment');
select public.mark_paid('00000000-0000-0000-0000-00000000a704', '2027-04-01', '2027-04-09', 7500);
select is((select amount_cents from public.recurring_status('2027-04-01')
  where id = '00000000-0000-0000-0000-00000000a704'), 7500::bigint, 'a different value becomes the month value');
select lives_ok($$ select public.mark_paid('00000000-0000-0000-0000-00000000a703', '2027-02-01', '2027-02-05') $$,
  'income can be marked as received');
select throws_ok($$ select public.mark_paid('00000000-0000-0000-0000-00000000a704', '2026-12-01', '2026-12-09') $$,
  '22023', null, 'month before the start');
select is((select status from public.recurring_status('2027-03-01')
  where id = '00000000-0000-0000-0000-00000000a703'), null, 'income not received has no status');

select lives_ok($$ delete from public.recurring_payments
  where item_id = '00000000-0000-0000-0000-00000000a704' and month = '2027-02-01' $$, 'unmark');
select is((select status from public.recurring_status('2027-02-01', '2027-02-10')
  where id = '00000000-0000-0000-0000-00000000a704'), 'late', 'unmarked goes back to late');

select public.end_recurring_item('00000000-0000-0000-0000-00000000a701', '2027-03-01');
select is((select count(*) from public.recurring_status('2027-04-01')
  where id = '00000000-0000-0000-0000-00000000a701')::int, 0, 'ended item is gone the month after');

select is((select total_cents || ' ' || end_month from public.recurring_commitments('2027-01-01')
  where id = '00000000-0000-0000-0000-00000000a702'), '50000 2027-10-01', 'installment commitment and end');
select is((select total_cents from public.recurring_commitments('2027-01-01')
  where id = '00000000-0000-0000-0000-00000000a701'), 30000::bigint, 'ended item counts until its end');
select is((select count(*) from public.recurring_commitments('2027-01-01')
  where id = '00000000-0000-0000-0000-00000000a703')::int, 0, 'income is not a commitment');

-- Dia 30 em fevereiro: último dia do mês, também no ano bissexto.
select public.create_recurring_item('00000000-0000-0000-0000-00000000a705', 'expense', 'open_ended', 'Condomínio',
  '2027-01-01', 30000, current_setting('test.cat')::uuid, 30::smallint);
select is((select due_on from public.recurring_status('2027-02-01')
  where id = '00000000-0000-0000-0000-00000000a705'), '2027-02-28'::date, 'day 30 in February 2027');
select is((select due_on from public.recurring_status('2028-02-01')
  where id = '00000000-0000-0000-0000-00000000a705'), '2028-02-29'::date, 'day 30 in February 2028 (leap year)');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000b7","role":"authenticated"}';
select throws_ok($$ select public.mark_paid('00000000-0000-0000-0000-00000000a704', '2027-05-01', '2027-05-09') $$,
  'P0002', null, 'B cannot pay A item');
select is((select count(*) from public.recurring_status('2027-03-01'))::int, 0, 'B sees nothing of A');

select * from finish();
rollback;
