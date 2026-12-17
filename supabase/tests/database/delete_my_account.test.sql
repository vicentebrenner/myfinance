begin;
select plan(6);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000a1', 'a1@test.local'),
  ('00000000-0000-0000-0000-0000000000b1', 'b1@test.local');

set local role anon;
select throws_ok('select public.delete_my_account()', '42501', null, 'anon cannot delete accounts');

reset role;
set local role authenticated;
set local request.jwt.claims = '{"role":"authenticated"}';
select throws_ok('select public.delete_my_account()', 'P0001', 'not signed in',
  'without a user id the function refuses');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}';
select lives_ok('select public.delete_my_account()', 'A deletes own account');

reset role;
select is((select count(*) from auth.users where id = '00000000-0000-0000-0000-0000000000a1')::int, 0,
  'A is gone from auth.users');
select is((select count(*) from public.profiles where user_id = '00000000-0000-0000-0000-0000000000a1')::int, 0,
  'A profile went with the cascade');
select is((select count(*) from public.profiles where user_id = '00000000-0000-0000-0000-0000000000b1')::int, 1,
  'B is untouched');

select * from finish();
rollback;
