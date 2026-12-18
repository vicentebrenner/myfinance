begin;
select plan(8);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000a1', 'a1@test.local'),
  ('00000000-0000-0000-0000-0000000000a2', 'a2@test.local');
insert into auth.mfa_factors (id, user_id, factor_type, status, secret, created_at, updated_at) values
  ('00000000-0000-0000-0000-00000000a101', '00000000-0000-0000-0000-0000000000a1', 'totp', 'verified', 'x', now(), now()),
  ('00000000-0000-0000-0000-00000000a201', '00000000-0000-0000-0000-0000000000a2', 'totp', 'unverified', 'x', now(), now());

select ok(
  (select 'pgrst.db_pre_request=private.require_mfa' = any(rolconfig) from pg_roles where rolname = 'authenticator'),
  'the API runs the check before every request');
select ok(not has_function_privilege('anon', 'private.seed_demo_data_at(date)', 'execute'), 'anon still cannot seed');
select ok(not has_function_privilege('anon', 'private.seed_demo_goals_at(date)', 'execute'), 'anon still cannot seed goals');

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated","aal":"aal1"}';
select throws_ok('select private.require_mfa()', '42501', 'mfa_required', 'password only is refused');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}';
select throws_ok('select private.require_mfa()', '42501', 'mfa_required', 'a token without aal is refused');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated","aal":"aal2"}';
select lives_ok('select private.require_mfa()', 'password and code are accepted');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a2","role":"authenticated","aal":"aal1"}';
select lives_ok('select private.require_mfa()', 'an unfinished setup does not lock the account');

set local role anon;
set local request.jwt.claims = '{"role":"anon"}';
select lives_ok('select private.require_mfa()', 'visitors are not affected');

select * from finish();
rollback;
