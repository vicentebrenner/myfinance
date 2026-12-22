begin;
select plan(16);

insert into neon_auth."user" (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'a@test.local'),
  ('00000000-0000-0000-0000-00000000000b', 'b@test.local');

select is((select count(*) from public.profiles where user_id in
  ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000b'))::int,
  2, 'profile created on signup');

insert into neon_auth."user" (id, email, name) values
  ('00000000-0000-0000-0000-00000000000c', 'c@test.local', '  Carla  '), ('00000000-0000-0000-0000-00000000000d', 'd@test.local', repeat('x', 80));
select is((select display_name from public.profiles where user_id = '00000000-0000-0000-0000-00000000000c'), 'Carla', 'the name goes to the profile, trimmed');
select is((select char_length(display_name) from public.profiles where user_id = '00000000-0000-0000-0000-00000000000d'), 60, 'a long name is cut to 60');
delete from neon_auth."user" where id in ('00000000-0000-0000-0000-00000000000c', '00000000-0000-0000-0000-00000000000d');

-- O app chama ensure_profile depois de entrar.
delete from public.profiles where user_id = '00000000-0000-0000-0000-00000000000a';
delete from public.categories where user_id = '00000000-0000-0000-0000-00000000000a';
set local role authenticated;
set local request.jwt.claims = '{"role":"authenticated"}';
select throws_ok('select public.ensure_profile()', 'P0001', 'not signed in', 'needs an account');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
select lives_ok($$ select public.ensure_profile('en') $$, 'creates the profile');
select is((select language || ' ' || (select count(*) from public.categories) from public.profiles), 'en 11', 'with language and categories');
select public.ensure_profile('pt');
select is((select language from public.profiles), 'en', 'a second call changes nothing');
reset role;
select ok((select relrowsecurity from pg_class where oid = 'public.profiles'::regclass), 'RLS enabled');

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
select is((select count(*) from public.profiles)::int, 1, 'A sees only own profile');
select is_empty($$ update public.profiles set display_name = 'x'
  where user_id = '00000000-0000-0000-0000-00000000000b' returning 1 $$, 'A cannot update B');
select throws_ok($$ update public.profiles set created_at = now() $$, '42501', null,
  'A cannot update non-editable columns');
select lives_ok($$ update public.profiles set display_name = 'Ana', theme = 'dark', onboarding_done = true $$,
  'A updates editable columns');
select ok(not has_table_privilege('authenticated', 'public.profiles', 'TRUNCATE'),
  'authenticated cannot truncate');

reset role;
select is((select column_default from information_schema.columns
  where table_schema = 'public' and table_name = 'profiles' and column_name = 'theme'), '''light''::text', 'light by default');
select throws_ok($$ update public.profiles set theme = 'system' $$, '23514', null, 'only light and dark');

set local role anonymous;
select throws_ok('select * from public.profiles', '42501', null, 'anon has no access');

select * from finish();
rollback;
