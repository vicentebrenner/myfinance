begin;
select plan(10);

-- Guarda geral: pega uma tabela ou função nova que nasça aberta.
select is_empty($$ select relname from pg_class
  where relnamespace = 'public'::regnamespace and relkind in ('r', 'p') and not relrowsecurity $$,
  'every table has RLS');
select is_empty($$ select relname from pg_class
  where relnamespace = 'public'::regnamespace and relkind in ('r', 'p', 'v', 'm')
    and has_table_privilege('anonymous', oid, 'select, insert, update, delete, truncate') $$,
  'anon reaches no table or view');
select is_empty($$ select relname from pg_class
  where relnamespace = 'public'::regnamespace and relkind in ('r', 'p', 'v', 'm')
    and has_table_privilege('authenticated', oid, 'insert, update, truncate') $$,
  'signed-in users write only to the granted columns');
select results_eq($$ select proname::text collate "default" from pg_proc
  where pronamespace = 'public'::regnamespace and prorettype <> 'trigger'::regtype
    and has_function_privilege('anonymous', oid, 'execute') order by 1 $$,
  array['cleanup_demo_users', 'create_demo_user', 'drop_pushes', 'mail_failed', 'queue_pushes', 'take_pushes']::text[],
  'without an account: the demo and what the Worker calls');
select is_empty($$ select proname from pg_proc
  where pronamespace in ('public'::regnamespace, 'private'::regnamespace) and prosecdef
    and not coalesce('search_path=""' = any (proconfig), false) $$,
  'every definer function pins the search_path');

select is_empty($$ select proname from pg_proc
  where pronamespace in ('public'::regnamespace, 'private'::regnamespace) and prosrc ~ '\mauth\.' $$,
  'nothing uses the auth schema, which loses the user in definer functions');

create table public.future_table (id int);
select ok(not has_table_privilege('authenticated', 'public.future_table', 'select'), 'a new table starts closed');

-- Teto por conta.
insert into neon_auth."user" (id, email) values
  ('00000000-0000-0000-0000-0000000000f1', 'f1@test.local'),
  ('00000000-0000-0000-0000-0000000000f2', 'f2@test.local');
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000f1","role":"authenticated"}';
insert into public.savings_goals (id, name, target_cents) select gen_random_uuid(), 'g' || n, 100 from generate_series(1, 200) n;
select throws_ok($$ insert into public.savings_goals (id, name, target_cents) values (gen_random_uuid(), 'one more', 100) $$,
  'P0001', 'account_limit', 'an account stops at the limit');
select is((select count(*) from public.savings_goals)::int, 200, 'the extra row is not saved');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000f2","role":"authenticated"}';
select lives_ok($$ insert into public.savings_goals (id, name, target_cents) values (gen_random_uuid(), 'mine', 100) $$,
  'the limit is per account');

select * from finish();
rollback;
