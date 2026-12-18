begin;
select plan(15);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'a@test.local'),
  ('00000000-0000-0000-0000-00000000000b', 'b@test.local');

select is((select count(*) from public.profiles where user_id in
  ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000b'))::int,
  2, 'profile created on signup');

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-00000000000c', 'c@test.local', '{"display_name":"  Carla  "}'),
  ('00000000-0000-0000-0000-00000000000d', 'd@test.local', jsonb_build_object('display_name', repeat('x', 80)));
select is((select display_name from public.profiles where user_id = '00000000-0000-0000-0000-00000000000c'),
  'Carla', 'signup name goes to the profile, trimmed');
select is((select char_length(display_name) from public.profiles where user_id = '00000000-0000-0000-0000-00000000000d'),
  60, 'long signup name is cut to 60');
delete from auth.users where id in ('00000000-0000-0000-0000-00000000000c', '00000000-0000-0000-0000-00000000000d');

-- Google manda o nome em full_name (ou name), não em display_name.
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-00000000000e', 'e@test.local', '{"full_name":" Gabi Souza ","name":"Gabi"}'),
  ('00000000-0000-0000-0000-00000000000f', 'f@test.local', '{"name":"Rui"}'),
  ('00000000-0000-0000-0000-000000000010', 'g@test.local', '{"display_name":"Bia","full_name":"Beatriz Lima"}');
select is((select display_name from public.profiles where user_id = '00000000-0000-0000-0000-00000000000e'),
  'Gabi Souza', 'Google full_name goes to the profile, trimmed');
select is((select display_name from public.profiles where user_id = '00000000-0000-0000-0000-00000000000f'),
  'Rui', 'Google name is used when there is no full_name');
select is((select display_name from public.profiles where user_id = '00000000-0000-0000-0000-000000000010'),
  'Bia', 'the name typed at signup wins over the Google name');
delete from auth.users where id in ('00000000-0000-0000-0000-00000000000e', '00000000-0000-0000-0000-00000000000f',
  '00000000-0000-0000-0000-000000000010');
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

set local role anon;
select throws_ok('select * from public.profiles', '42501', null, 'anon has no access');

select * from finish();
rollback;
