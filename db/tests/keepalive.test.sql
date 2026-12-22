begin;
select plan(5);

select has_function('public', 'keepalive', array[]::text[], 'keepalive() exists');

update ops.heartbeat set pinged_at = '2000-01-01' where id = 1;

set local role anonymous;
select lives_ok('select public.keepalive()', 'anon can run keepalive()');
select throws_ok('select * from ops.heartbeat', '42501', null, 'anon cannot read ops.heartbeat');
select throws_ok('select * from public.profiles', '42501', null, 'anon still has no access to profiles');
reset role;

select ok((select pinged_at > now() - interval '1 minute' from ops.heartbeat where id = 1), 'pinged_at updated');

select * from finish();
rollback;
