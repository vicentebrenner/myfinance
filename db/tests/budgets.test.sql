begin;
select plan(18);

insert into neon_auth."user" (id, email) values
  ('00000000-0000-0000-0000-0000000000c8', 'c8@test.local'),
  ('00000000-0000-0000-0000-0000000000c9', 'c9@test.local');

create function pg_temp.cat(p_user text, p_name text) returns uuid language sql as $$
  select id from public.categories where user_id = p_user::uuid and name = p_name
$$;

insert into public.budgets (user_id, category_id, month, amount_cents) values
  ('00000000-0000-0000-0000-0000000000c9', pg_temp.cat('00000000-0000-0000-0000-0000000000c9', 'Mercado'),
   '2027-01-01', 10000),
  ('00000000-0000-0000-0000-0000000000c8', pg_temp.cat('00000000-0000-0000-0000-0000000000c8', 'Saúde'),
   '2027-01-01', 30000);

select set_config('test.b_lazer', pg_temp.cat('00000000-0000-0000-0000-0000000000c9', 'Lazer')::text, true);

select ok((select relrowsecurity from pg_class where oid = 'public.budgets'::regclass), 'RLS enabled');

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000c8","role":"authenticated"}';

select lives_ok($$ select public.set_budget(pg_temp.cat('00000000-0000-0000-0000-0000000000c8', 'Mercado'),
  '2027-01-01', 50000) $$, 'A sets a budget');
select lives_ok($$ select public.set_budget(pg_temp.cat('00000000-0000-0000-0000-0000000000c8', 'Mercado'),
  '2027-01-01', 60000) $$, 'A changes the same budget');
select is((select count(*) from public.budgets where month = '2027-01-01'
  and category_id = pg_temp.cat('00000000-0000-0000-0000-0000000000c8', 'Mercado'))::int, 1, 'still one row');
select is((select amount_cents from public.budgets where month = '2027-01-01'
  and category_id = pg_temp.cat('00000000-0000-0000-0000-0000000000c8', 'Mercado')), 60000::bigint, 'new value');
select lives_ok($$ select public.set_budget(pg_temp.cat('00000000-0000-0000-0000-0000000000c8', 'Lazer'),
  '2027-01-01', 0) $$, 'zero is a valid budget');
select throws_ok($$ select public.set_budget(pg_temp.cat('00000000-0000-0000-0000-0000000000c8', 'Lazer'),
  '2027-01-01', -1) $$, '23514', null, 'negative budget');
select throws_ok($$ select public.set_budget(pg_temp.cat('00000000-0000-0000-0000-0000000000c8', 'Lazer'),
  '2027-01-02', 1) $$, '23514', null, 'month not on day 1');
select throws_ok($$ select public.set_budget(current_setting('test.b_lazer')::uuid, '2027-01-01', 1) $$,
  '23503', null, 'category of B');

select is((select count(*) from public.budgets)::int, 3, 'A sees only own budgets');
select is_empty($$ delete from public.budgets where user_id = '00000000-0000-0000-0000-0000000000c9' returning 1 $$,
  'A cannot delete B budget');
select throws_ok($$ insert into public.budgets (category_id, month, amount_cents)
  values (pg_temp.cat('00000000-0000-0000-0000-0000000000c8', 'Lazer'), '2027-03-01', 1) $$,
  '42501', null, 'no direct insert');
select throws_ok($$ update public.budgets set amount_cents = 1 $$, '42501', null, 'no direct update');

-- Copiar não sobrescreve o que já existe e não traz categoria arquivada.
select public.set_budget(pg_temp.cat('00000000-0000-0000-0000-0000000000c8', 'Mercado'), '2027-02-01', 70000);
reset role;
update public.categories set archived_at = now()
where id = pg_temp.cat('00000000-0000-0000-0000-0000000000c8', 'Saúde');
set local role authenticated;
select is(public.copy_budget('2027-01-01', '2027-02-01'), 1, 'only Lazer is copied');
select is((select amount_cents from public.budgets where month = '2027-02-01'
  and category_id = pg_temp.cat('00000000-0000-0000-0000-0000000000c8', 'Mercado')), 70000::bigint,
  'existing February budget is kept');
select is((select count(*) from public.budgets where month = '2027-02-01')::int, 2, 'two budgets in February');

select throws_ok($$ select public.set_budget(pg_temp.cat('00000000-0000-0000-0000-0000000000c8', 'Saúde'),
  '2027-03-01', 1000) $$, '22023', 'category_archived', 'archived category gets no new budget');

reset role;
set local role anonymous;
select throws_ok('select * from public.budgets', '42501', null, 'anon has no access');

select * from finish();
rollback;
