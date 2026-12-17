begin;
select plan(5);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'a@test.local'),
  ('00000000-0000-0000-0000-00000000000b', 'b@test.local');

select is((select count(*) from public.profiles)::int, 2, 'profile created on signup');
select ok((select relrowsecurity from pg_class where oid = 'public.profiles'::regclass), 'RLS enabled');

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
select is((select count(*) from public.profiles)::int, 1, 'A sees only own profile');
select is_empty($$ update public.profiles set display_name = 'x'
  where user_id = '00000000-0000-0000-0000-00000000000b' returning 1 $$, 'A cannot update B');

reset role;
set local role anon;
select throws_ok('select * from public.profiles', '42501', null, 'anon has no access');

select * from finish();
rollback;
