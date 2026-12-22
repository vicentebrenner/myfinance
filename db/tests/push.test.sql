begin;
select plan(20);

insert into neon_auth."user" (id, email) values
  ('00000000-0000-0000-0000-0000000000f1', 'f1@test.local'),
  ('00000000-0000-0000-0000-0000000000f2', 'f2@test.local');
insert into neon_auth."user" (id, email) values ('00000000-0000-0000-0000-0000000000f3', 'f3@demo.invalid');
insert into private.demo_users (user_id) values ('00000000-0000-0000-0000-0000000000f3');

-- Um segredo conhecido só neste teste.
create or replace function private.check_push_secret(p_secret text) returns void
language plpgsql set search_path = '' as $$
begin
  if p_secret is distinct from 'segredo' then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
end $$;
create function pg_temp.device(n int) returns text language sql as $$
  select public.save_push_subscription('https://fcm.googleapis.com/fcm/send/' || n, repeat('A', 87), repeat('B', 22));
  select 'saved'
$$;
grant execute on function pg_temp.device(int) to authenticated;

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000f1","role":"authenticated"}';
select public.create_recurring_item('00000000-0000-0000-0000-00000000f002', 'expense', 'open_ended', 'Aluguel',
  '2030-02-01', 100000, (select id from public.categories where name = 'Mercado'), 12::smallint);
select lives_ok($$ select pg_temp.device(1) $$, 'saves the device');
select throws_ok($$ select public.save_push_subscription('https://evil.example/x', repeat('A', 87), repeat('B', 22)) $$,
  '23514', null, 'only known push services');
select throws_ok($$ select * from private.push_subscriptions $$, '42501', null, 'devices are not readable');
select throws_ok($$ select * from public.take_pushes('segredo') $$, '42501', null, 'signed-in users cannot take the queue');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000f2","role":"authenticated"}';
select public.create_recurring_item('00000000-0000-0000-0000-00000000f003', 'expense', 'open_ended', 'Internet',
  '2030-02-01', 5000, (select id from public.categories where name = 'Mercado'), 12::smallint);
select pg_temp.device(2);
select public.remove_push_subscription('https://fcm.googleapis.com/fcm/send/1');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000f3","role":"authenticated"}';
select throws_ok($$ select pg_temp.device(3) $$, '42501', 'not_allowed', 'the demo has no pushes');

reset role;
select is((select count(*) from private.push_subscriptions)::int, 2, 'nobody removes the device of another account');

set local role anonymous;
set local request.jwt.claims = '{"sub":"anonymous","role":"anonymous"}';
select throws_ok($$ select public.queue_pushes('errado') $$, '42501', 'not_allowed', 'needs the secret to queue');
select lives_ok($$ select public.queue_pushes('segredo', '2030-02-10') $$, 'queues the alerts');
reset role;
select is(current_setting('myfinance.uid'), '', 'no account is left behind');
select results_eq($$ select user_id, alert ->> 'name' from private.push_outbox order by 1 $$,
  $$ values ('00000000-0000-0000-0000-0000000000f1'::uuid, 'Aluguel'),
            ('00000000-0000-0000-0000-0000000000f2'::uuid, 'Internet') $$, 'each account gets only its own alerts');

set local role anonymous;
select throws_ok($$ select * from public.take_pushes('errado') $$, '42501', 'not_allowed', 'needs the secret');
select throws_ok($$ select public.drop_pushes(null, '{}') $$, '42501', 'not_allowed', 'needs the secret to drop');
select results_eq($$ select right(endpoint, 1), alerts -> 0 ->> 'name' from public.take_pushes('segredo') order by 1 $$,
  $$ values ('1', 'Aluguel'), ('2', 'Internet') $$, 'the Worker takes every device');
select is((select count(*) from public.take_pushes('segredo'))::int, 0, 'each alert leaves once');
select public.drop_pushes('segredo', array['https://fcm.googleapis.com/fcm/send/2']);

reset role;
select public.queue_pushes('segredo', '2030-02-11');
select is((select count(*) from private.push_outbox where sent_at is null)::int, 0, 'the same alert is not queued again');
select is((select count(*) from private.push_subscriptions)::int, 1, 'drops a dead device');

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000f2","role":"authenticated"}';
select pg_temp.device(1);
reset role;
select is((select user_id from private.push_subscriptions), '00000000-0000-0000-0000-0000000000f2'::uuid,
  'the device belongs to the last account that signed in');

set local role authenticated;
select pg_temp.device(n) from generate_series(10, 15) n;
reset role;
select is((select count(*) from private.push_subscriptions)::int, 4, 'at most 4 devices');
select ok(exists (select 1 from private.push_subscriptions where endpoint like '%/15'), 'keeps the newest');

set local role authenticated;
select public.remove_push_subscription();
reset role;
select is((select count(*) from private.push_subscriptions)::int, 0, 'signing out everywhere removes all devices');

select * from finish();
rollback;
