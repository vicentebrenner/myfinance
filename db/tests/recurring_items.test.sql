begin;
select plan(35);

insert into neon_auth."user" (id, email) values
  ('00000000-0000-0000-0000-0000000000e1', 'e1@test.local'),
  ('00000000-0000-0000-0000-0000000000e2', 'e2@test.local');

select set_config('test.a_cat', (select id::text from public.categories
  where user_id = '00000000-0000-0000-0000-0000000000e1' and name = 'Contas'), true);
select set_config('test.b_cat', (select id::text from public.categories
  where user_id = '00000000-0000-0000-0000-0000000000e2' and name = 'Contas'), true);

-- Item de B, gravado direto (sem RLS), para os testes de isolamento.
insert into public.recurring_items (id, user_id, kind, schedule, name, category_id, start_month)
values ('00000000-0000-0000-0000-0000000e2e01', '00000000-0000-0000-0000-0000000000e2', 'expense',
  'open_ended', 'Internet B', current_setting('test.b_cat')::uuid, '2027-01-01');

select ok((select relrowsecurity from pg_class where oid = 'public.recurring_items'::regclass), 'RLS on items');
select ok((select relrowsecurity from pg_class where oid = 'public.recurring_amounts'::regclass), 'RLS on amounts');
select ok((select relrowsecurity from pg_class where oid = 'public.recurring_overrides'::regclass), 'RLS on overrides');
select ok((select relrowsecurity from pg_class where oid = 'public.recurring_payments'::regclass), 'RLS on payments');

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000e1","role":"authenticated"}';

select lives_ok(format($$ select public.create_recurring_item('00000000-0000-0000-0000-0000000e1e01', 'expense', 'open_ended', 'Internet', '2027-01-01', 9990, %L, 10::smallint, null, null) $$,
  current_setting('test.a_cat')), 'A creates an open-ended item');
select lives_ok(format($$ select public.create_recurring_item('00000000-0000-0000-0000-0000000e1e01', 'expense', 'open_ended', 'Internet', '2027-01-01', 9990, %L, 10::smallint, null, null) $$,
  current_setting('test.a_cat')), 'the same id again is ignored');
select is((select count(*) from public.recurring_items where id = '00000000-0000-0000-0000-0000000e1e01')::int,
  1, 'one item');
select is((select count(*) from public.recurring_amounts where item_id = '00000000-0000-0000-0000-0000000e1e01')::int,
  1, 'one amount version');

select lives_ok(format($$ select public.create_recurring_item('00000000-0000-0000-0000-0000000e1e03', 'expense', 'installment', 'Notebook', '2027-01-01', 5000, %L, null, null, 10::smallint) $$,
  current_setting('test.a_cat')), 'A creates a 10x installment');
select is((select end_month from public.recurring_items where id = '00000000-0000-0000-0000-0000000e1e03'),
  '2027-10-01'::date, 'installment end is start + 9 months');
select lives_ok(format($$ select public.create_recurring_item('00000000-0000-0000-0000-0000000e1e02', 'expense', 'fixed_term', 'Faculdade', '2027-01-01', 80000, %L, 5::smallint, '2027-06-01', null) $$,
  current_setting('test.a_cat')), 'A creates a fixed-term item');

select throws_ok($$ select public.create_recurring_item(gen_random_uuid(), 'expense', 'open_ended', 'X', '2027-01-01', 100, null, null, null, null) $$, '23514', null, 'expense needs a category');
select throws_ok(format($$ select public.create_recurring_item(gen_random_uuid(), 'income', 'open_ended', 'X', '2027-01-01', 100, %L, null, null, null) $$, current_setting('test.a_cat')), '23514', null, 'income has no category');
select throws_ok($$ select public.create_recurring_item(gen_random_uuid(), 'income', 'installment', 'X', '2027-01-01', 100, null, null, null, 3::smallint) $$, '23514', null, 'income cannot be an installment');
select throws_ok(format($$ select public.create_recurring_item(gen_random_uuid(), 'expense', 'fixed_term', 'X', '2027-01-01', 100, %L, null, null, null) $$, current_setting('test.a_cat')), '23514', null, 'fixed term needs an end');
select throws_ok(format($$ select public.create_recurring_item(gen_random_uuid(), 'expense', 'open_ended', '   ', '2027-01-01', 100, %L, null, null, null) $$, current_setting('test.a_cat')), '23514', null, 'blank name');
select throws_ok(format($$ select public.create_recurring_item(gen_random_uuid(), 'expense', 'open_ended', 'X', '2027-01-01', 100, %L, 32::smallint, null, null) $$, current_setting('test.a_cat')), '23514', null, 'due day 32');
select throws_ok(format($$ select public.create_recurring_item(gen_random_uuid(), 'expense', 'open_ended', 'X', '2027-01-02', 100, %L, null, null, null) $$, current_setting('test.a_cat')), '23514', null, 'month not on day 1');
select throws_ok(format($$ select public.create_recurring_item(gen_random_uuid(), 'expense', 'open_ended', 'X', '2027-01-01', 0, %L, null, null, null) $$, current_setting('test.a_cat')), '23514', null, 'zero amount');
select throws_ok(format($$ select public.create_recurring_item(gen_random_uuid(), 'expense', 'open_ended', 'X', '2027-01-01', 100, %L, null, null, null) $$, current_setting('test.b_cat')), '23503', null, 'category of B');

select is((select count(*) from public.recurring_items)::int, 3, 'A sees only own items');
select is_empty($$ delete from public.recurring_items where id = '00000000-0000-0000-0000-0000000e2e01' returning 1 $$,
  'A cannot delete B item');
select throws_ok($$ update public.recurring_items set user_id = '00000000-0000-0000-0000-0000000000e2' $$,
  '42501', null, 'A cannot change user_id');
select throws_ok($$ update public.recurring_items set start_month = '2026-01-01' $$,
  '42501', null, 'A cannot change start_month directly');
select throws_ok($$ insert into public.recurring_amounts (item_id, effective_month, amount_cents)
  values ('00000000-0000-0000-0000-0000000e1e01', '2027-05-01', 1) $$, '42501', null, 'no direct amount insert');
select throws_ok($$ insert into public.recurring_overrides (item_id, month, amount_cents)
  values ('00000000-0000-0000-0000-0000000e1e01', '2027-05-01', 1) $$, '42501', null, 'no direct override insert');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000e2","role":"authenticated"}';
select throws_ok($$ select public.set_recurring_amount('00000000-0000-0000-0000-0000000e1e01', '2027-02-01', 1, 'from_now') $$,
  'P0002', null, 'B cannot change A amount');
select throws_ok($$ select public.end_recurring_item('00000000-0000-0000-0000-0000000e1e01', '2027-02-01') $$,
  'P0002', null, 'B cannot end A item');

-- Cenário 12: encerrar mantém os meses anteriores; apagar tira de todos os meses.
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000e1","role":"authenticated"}';
select lives_ok($$ select public.end_recurring_item('00000000-0000-0000-0000-0000000e1e01', '2027-03-01') $$, 'A ends item');
select is(public.recurring_month_amount('00000000-0000-0000-0000-0000000e1e01', '2027-03-01'), 9990::bigint, 'last month counts');
select is(public.recurring_month_amount('00000000-0000-0000-0000-0000000e1e01', '2027-04-01'), null, 'after the end it is gone');
select is(public.recurring_month_amount('00000000-0000-0000-0000-0000000e1e01', '2027-01-01'), 9990::bigint, 'earlier months stay');

select public.set_recurring_amount('00000000-0000-0000-0000-0000000e1e02', '2027-02-01', 0, 'this_month');
reset role;
insert into public.recurring_payments (user_id, item_id, month, paid_on)
values ('00000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-0000000e1e02', '2027-01-01', '2027-01-05');
set local role authenticated;
select lives_ok($$ delete from public.recurring_items where id = '00000000-0000-0000-0000-0000000e1e02' $$, 'A deletes item');
reset role;
select is((select count(*) from public.recurring_amounts where item_id = '00000000-0000-0000-0000-0000000e1e02')
  + (select count(*) from public.recurring_overrides where item_id = '00000000-0000-0000-0000-0000000e1e02')
  + (select count(*) from public.recurring_payments where item_id = '00000000-0000-0000-0000-0000000e1e02'),
  0::bigint, 'versions, overrides and payments are gone');

set local role anonymous;
select throws_ok('select * from public.recurring_items', '42501', null, 'anon has no access');

select * from finish();
rollback;
