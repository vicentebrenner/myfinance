begin;
select plan(3);

create or replace function private.check_push_secret(p_secret text) returns void language sql as '';
update ops.heartbeat set pinged_at = '2000-01-01' where id = 1;

set local role anonymous;
select public.cleanup_demo_users('segredo');
select throws_ok('select * from ops.heartbeat', '42501', null, 'anon cannot read ops.heartbeat');
select throws_ok('select * from public.profiles', '42501', null, 'anon has no access to profiles');
reset role;

select ok((select pinged_at > now() - interval '1 minute' from ops.heartbeat where id = 1),
  'the cleanup leaves a sign that it ran');

select * from finish();
rollback;
