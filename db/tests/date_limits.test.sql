begin;
select plan(5);

insert into neon_auth."user" (id, email) values ('00000000-0000-0000-0000-0000000000e1', 'e1@test.local');
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000e1","role":"authenticated"}';
set local statement_timeout = '5s';

select throws_ok($$ insert into public.transactions (id, kind, amount_cents, occurred_on)
  values (gen_random_uuid(), 'income', 1, 'infinity') $$, '23514', null, 'no infinite date');
select throws_ok($$ select public.create_recurring_item(gen_random_uuid(), 'income', 'open_ended', 'x', 'infinity', 1) $$,
  '23514', null, 'not even in a fixed item');
insert into public.transactions (id, kind, amount_cents, occurred_on) values (gen_random_uuid(), 'income', 1, '1900-01-01');
select public.create_recurring_item(gen_random_uuid(), 'income', 'open_ended', 'x', '2030-01-01', 1);
select is((select count(*) from public.month_history('infinity'))::int, 241, 'the history ends');
select is((select count(*) from public.month_history('2030-01-01'))::int, 241, 'and goes back 20 years');
select lives_ok($$ select * from public.recurring_commitments('-infinity', 'infinity') $$, 'the commitments end');

select * from finish();
rollback;
