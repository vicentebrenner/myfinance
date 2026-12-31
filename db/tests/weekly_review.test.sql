begin;
select plan(33);

insert into neon_auth."user" (id, email) values
  ('00000000-0000-0000-0000-0000000000d1', 'd1@test.local'),
  ('00000000-0000-0000-0000-0000000000d2', 'd2@test.local');

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000d1","role":"authenticated"}';
create temp table cat as select id from public.categories where name = 'Contas';

-- 2030-01-08 é terça. Diarista toda semana; terapia a cada duas.
select public.create_recurring_item('00000000-0000-0000-0000-00000000d101', 'expense', 'weekly', 'Diarista',
  '2030-01-01', 15000, (select id from cat), p_every_weeks => 1::smallint, p_first_day => '2030-01-08');
select public.create_recurring_item('00000000-0000-0000-0000-00000000d102', 'expense', 'weekly', 'Terapia',
  '2030-01-01', 10000, (select id from cat), p_every_weeks => 2::smallint, p_first_day => '2030-01-08');

create function pg_temp.amount(p_item text, p_month date) returns bigint language sql as $$
  select public.recurring_month_amount(('00000000-0000-0000-0000-00000000' || p_item)::uuid, p_month)
$$;

select is(pg_temp.amount('d101', '2029-12-01'), null, 'nothing before it starts');
select is(pg_temp.amount('d101', '2030-01-01'), 60000::bigint, 'the first month counts from the first day');
select is(pg_temp.amount('d101', '2030-02-01'), 60000::bigint, 'four Tuesdays');
select is(pg_temp.amount('d101', '2030-04-01'), 75000::bigint, 'five Tuesdays');
select is((select array_agg(pg_temp.amount('d102', m::date) order by m) from generate_series(date '2030-01-01', date '2030-06-01', interval '1 month') m),
  array[20000, 20000, 20000, 30000, 20000, 20000]::bigint[], 'every two weeks, three times in April');
select is((select count(*) from generate_series(date '2030-01-08', date '2039-12-31', interval '7 days'))::bigint * 15000,
  (select sum(pg_temp.amount('d101', m::date)) from generate_series(date '2030-01-01', date '2039-12-01', interval '1 month') m)::bigint,
  'ten years with no day lost or repeated');
select results_eq($$ select times, each_cents, due_on, every_weeks, first_day, installment_number
  from public.recurring_status('2030-04-01') where name = 'Diarista' $$,
  $$ values (5, 15000::bigint, date '2030-04-30', 1::smallint, date '2030-01-08', null::int) $$, 'due on the last visit');
select is((select due_on from public.recurring_status('2030-02-01') where name = 'Terapia'), date '2030-02-19', 'last visit every two weeks');
select is((select status from public.recurring_status('2030-02-01', '2030-02-26') where name = 'Diarista'), 'pending', 'pending until the last visit');
select is((select status from public.recurring_status('2030-02-01', '2030-02-27') where name = 'Diarista'), 'late', 'late after it');
select is((select fixed_cents from public.month_summary('2030-04-01')), 105000::bigint, 'counts in the month');

select public.mark_paid('00000000-0000-0000-0000-00000000d101', '2030-04-01', '2030-04-30', 60000);
select is(pg_temp.amount('d101', '2030-04-01'), 60000::bigint, 'one visit missed: the paid total wins');
select public.set_recurring_amount('00000000-0000-0000-0000-00000000d101', '2030-05-01', 16000, 'from_now');
select is(pg_temp.amount('d101', '2030-05-01'), 64000::bigint, 'the new amount is for each visit');
select is(pg_temp.amount('d101', '2030-03-01'), 60000::bigint, 'months before do not change');
select public.end_recurring_item('00000000-0000-0000-0000-00000000d102', '2030-03-01');
select is(pg_temp.amount('d102', '2030-04-01'), null, 'can be ended');

select throws_ok($$ select public.create_recurring_item('00000000-0000-0000-0000-00000000d103', 'expense', 'weekly', 'X',
  '2030-01-01', 1, (select id from cat), p_every_weeks => 1::smallint) $$, '23514', null, 'needs the first day');
select throws_ok($$ select public.create_recurring_item('00000000-0000-0000-0000-00000000d103', 'expense', 'weekly', 'X',
  '2030-01-01', 1, (select id from cat), p_every_weeks => 1::smallint, p_first_day => '2030-02-01') $$, '23514', null, 'the first day is in the first month');
select throws_ok($$ select public.create_recurring_item('00000000-0000-0000-0000-00000000d103', 'expense', 'open_ended', 'X',
  '2030-01-01', 1, (select id from cat), p_every_weeks => 1::smallint, p_first_day => '2030-01-01') $$, '23514', null, 'only a weekly bill has weeks');

-- Financiamento de 35 anos.
select lives_ok($$ select public.create_recurring_item('00000000-0000-0000-0000-00000000d104', 'expense', 'installment', 'Casa',
  '2030-01-01', 200000, (select id from cat), null, null, 420::smallint) $$, '420 installments');
select is((select end_month from public.recurring_items where name = 'Casa'), date '2064-12-01', 'ends 35 years later');
select throws_ok($$ select public.create_recurring_item('00000000-0000-0000-0000-00000000d105', 'expense', 'installment', 'X',
  '2030-01-01', 1, (select id from cat), null, null, 421::smallint) $$, '23514', null, 'no more than that');

-- Reajuste do aluguel em março.
select public.create_recurring_item('00000000-0000-0000-0000-00000000d106', 'expense', 'open_ended', 'Aluguel',
  '2030-03-01', 180000, (select id from cat), 10::smallint, p_review_month => 3::smallint);
create function pg_temp.reviews(p_today date) returns text language sql as $$
  select string_agg(key || ' ' || amount_cents, ',') from public.notifications(p_today) where kind = 'review'
$$;
select is(pg_temp.reviews('2030-03-15'), null, 'not in the month it starts');
select is(pg_temp.reviews('2031-02-28'), null, 'not before');
select is(pg_temp.reviews('2031-03-01'), 'review:00000000-0000-0000-0000-00000000d106:2031-03 180000', 'warns in the month');
select is(pg_temp.reviews('2031-04-01'), null, 'not after');
select is((select count(*) from jsonb_array_elements(private.my_alerts('2031-03-01')) a where a ->> 'kind' = 'review')::int, 1, 'goes to the phone too');
select public.update_recurring_item('00000000-0000-0000-0000-00000000d106', 'Aluguel', (select id from cat), 10::smallint,
  '2031-03-01', 190000, 'from_now');
select is(pg_temp.reviews('2031-03-02'), null, 'changing the amount clears it');
select is(pg_temp.reviews('2032-03-01'), 'review:00000000-0000-0000-0000-00000000d106:2032-03 190000', 'the other fields do not turn it off');
select public.update_recurring_item('00000000-0000-0000-0000-00000000d106', 'Aluguel', (select id from cat), 10::smallint, p_review_month => 0::smallint);
select is(pg_temp.reviews('2032-03-01'), null, 'zero turns it off');
select public.update_recurring_item('00000000-0000-0000-0000-00000000d106', 'Aluguel', (select id from cat), 10::smallint, p_review_month => 5::smallint);
select throws_ok($$ select public.update_recurring_item('00000000-0000-0000-0000-00000000d101', 'Diarista',
  (select id from cat), null, p_review_month => 5::smallint) $$, '23514', null, 'only a monthly bill has it');

-- Backup: outra conta recebe tudo igual.
select set_config('test.backup', jsonb_build_object(
  'categories', (select jsonb_agg(c) from public.categories c),
  'recurring_items', (select jsonb_agg(i) from public.recurring_items i),
  'recurring_amounts', (select jsonb_agg(a) from public.recurring_amounts a))::text, true);
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000d2","role":"authenticated"}';
select lives_ok($$ select public.restore_backup(current_setting('test.backup')::jsonb) $$, 'restores');
select is((select times || ' ' || first_day from public.recurring_status('2030-04-01') where name = 'Diarista'), '5 2030-01-08', 'the week comes back');
select is((select review_month from public.recurring_status('2030-04-01') where name = 'Aluguel'), 5::smallint, 'so does the review month');

select * from finish();
rollback;
