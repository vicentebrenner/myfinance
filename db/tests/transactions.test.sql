begin;
select plan(13);

insert into neon_auth."user" (id, email) values
  ('00000000-0000-0000-0000-0000000000d1', 'd1@test.local'),
  ('00000000-0000-0000-0000-0000000000d2', 'd2@test.local');

select set_config('test.a_cat', (select id::text from public.categories
  where user_id = '00000000-0000-0000-0000-0000000000d1' and name = 'Mercado'), true);
select set_config('test.b_cat', (select id::text from public.categories
  where user_id = '00000000-0000-0000-0000-0000000000d2' and name = 'Mercado'), true);
insert into public.transactions (id, user_id, kind, amount_cents, category_id, occurred_on)
values ('00000000-0000-0000-0000-00000000d2d2', '00000000-0000-0000-0000-0000000000d2', 'expense', 500,
  current_setting('test.b_cat')::uuid, '2027-01-10');
select ok((select relrowsecurity from pg_class where oid = 'public.transactions'::regclass), 'RLS enabled');

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000d1","role":"authenticated"}';

select throws_ok(format($$ insert into public.transactions (id, kind, amount_cents, category_id, occurred_on)
  values (gen_random_uuid(), 'expense', 0, %L, '2027-01-10') $$, current_setting('test.a_cat')),
  '23514', null, 'zero amount is rejected');
select throws_ok(format($$ insert into public.transactions (id, kind, amount_cents, category_id, occurred_on)
  values (gen_random_uuid(), 'expense', 1000000001, %L, '2027-01-10') $$, current_setting('test.a_cat')),
  '23514', null, 'amount over R$ 10.000.000,00 is rejected');
select throws_ok($$ insert into public.transactions (id, kind, amount_cents, occurred_on)
  values (gen_random_uuid(), 'expense', 100, '2027-01-10') $$, '23514', null, 'expense needs a category');
select throws_ok(format($$ insert into public.transactions (id, kind, amount_cents, category_id, occurred_on)
  values (gen_random_uuid(), 'income', 100, %L, '2027-01-10') $$, current_setting('test.a_cat')),
  '23514', null, 'income has no category');
select throws_ok(format($$ insert into public.transactions (id, kind, amount_cents, occurred_on, description)
  values (gen_random_uuid(), 'income', 100, '2027-01-10', %L) $$, repeat('x', 141)),
  '23514', null, 'description over 140 chars is rejected');
select throws_ok(format($$ insert into public.transactions (id, kind, amount_cents, category_id, occurred_on)
  values (gen_random_uuid(), 'expense', 100, %L, '2027-01-10') $$, current_setting('test.b_cat')),
  '23503', null, 'A cannot use a category of B');

-- Cenário 11: o mesmo id enviado duas vezes cria um lançamento só.
select lives_ok(format($$ insert into public.transactions (id, kind, amount_cents, category_id, occurred_on)
  values ('00000000-0000-0000-0000-00000000d1d1', 'expense', 1250, %L, '2027-01-10')
  on conflict (id) do nothing $$, current_setting('test.a_cat')), 'first send');
select lives_ok(format($$ insert into public.transactions (id, kind, amount_cents, category_id, occurred_on)
  values ('00000000-0000-0000-0000-00000000d1d1', 'expense', 1250, %L, '2027-01-10')
  on conflict (id) do nothing $$, current_setting('test.a_cat')), 'second send is ignored');
select is((select count(*) from public.transactions)::int, 1, 'A sees one transaction, not B one');

select is_empty($$ update public.transactions set amount_cents = 1
  where id = '00000000-0000-0000-0000-00000000d2d2' returning 1 $$, 'A cannot edit B transaction');
select throws_ok($$ update public.transactions set user_id = '00000000-0000-0000-0000-0000000000d2' $$,
  '42501', null, 'A cannot change user_id');

reset role;
set local role anonymous;
select throws_ok('select * from public.transactions', '42501', null, 'anon has no access');

select * from finish();
rollback;
