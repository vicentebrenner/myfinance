begin;
select plan(7);

insert into neon_auth."user" (id, email) values
  ('00000000-0000-0000-0000-0000000000c7', 'c7@test.local'),
  ('00000000-0000-0000-0000-0000000000c8', 'c8@test.local');
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000c7","role":"authenticated"}';
insert into public.savings_goals (id, name, target_cents) values
  ('00000000-0000-0000-0000-00000000c701', 'Teste', 10000), ('00000000-0000-0000-0000-00000000c702', 'Viagem', 10000);
select public.goal_deposit(gen_random_uuid(), '00000000-0000-0000-0000-00000000c701', 100000000, public.today_sp());
select public.goal_deposit(gen_random_uuid(), '00000000-0000-0000-0000-00000000c702', 500, public.today_sp());

select throws_ok($$ select public.delete_closed_goal('00000000-0000-0000-0000-00000000c701') $$, 'P0001', 'goal_open', 'an open goal is refused');
select public.close_goal('00000000-0000-0000-0000-00000000c701');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000c8","role":"authenticated"}';
select throws_ok($$ select public.delete_closed_goal('00000000-0000-0000-0000-00000000c701') $$, 'P0002', null, 'other user cannot delete it');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000c7","role":"authenticated"}';
select is((select saved_cents from public.month_summary(date_trunc('month', public.today_sp())::date)), 100000500::bigint, 'counts before');
select lives_ok($$ select public.delete_closed_goal('00000000-0000-0000-0000-00000000c701') $$, 'the owner deletes a closed goal');
select is((select array_agg(name) from public.savings_goals), array['Viagem'], 'only that one is gone');
select is((select saved_cents from public.month_summary(date_trunc('month', public.today_sp())::date)), 500::bigint, 'its amounts leave the month');
select throws_ok($$ select public.delete_closed_goal('00000000-0000-0000-0000-00000000c701') $$, 'P0002', null, 'a second time it is not there');

select * from finish();
rollback;
