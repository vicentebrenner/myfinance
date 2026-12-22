begin;
select plan(20);

insert into neon_auth."user" (id, email) values
  ('00000000-0000-0000-0000-0000000000f1', 'f1@test.local'),
  ('00000000-0000-0000-0000-0000000000f2', 'f2@test.local');

select ok((select relrowsecurity from pg_class where oid = 'public.notification_reads'::regclass), 'RLS enabled');

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000f1","role":"authenticated"}';

create temp table cat as
  select (select id from public.categories where name = 'Mercado') as mercado,
         (select id from public.categories where name = 'Lazer') as lazer;

select public.create_recurring_item('00000000-0000-0000-0000-00000000f001', 'income', 'open_ended', 'Salário',
  '2030-01-01', 500000);
select public.create_recurring_item('00000000-0000-0000-0000-00000000f002', 'expense', 'open_ended', 'Aluguel',
  '2030-02-01', 100000, (select mercado from cat), 12::smallint);
select public.create_recurring_item('00000000-0000-0000-0000-00000000f003', 'expense', 'installment', 'Notebook',
  '2030-04-01', 10000, (select mercado from cat), 20::smallint, null, 3::smallint);
select public.set_budget((select mercado from cat), '2030-03-01', 10000);
select public.set_budget((select lazer from cat), '2030-03-01', 10000);
select public.set_budget((select mercado from cat), '2030-05-01', 40000);

-- Previsão
select is((select array_agg(to_char(month, 'YYYY-MM')) from public.forecast(6, '2030-03-31')),
  array['2030-04', '2030-05', '2030-06', '2030-07', '2030-08', '2030-09'], 'six months after the current one');
select is((select array_agg(fixed_cents) from public.forecast(6, '2030-03-10')),
  array[110000, 110000, 110000, 100000, 100000, 100000]::bigint[], 'installment leaves after its last month');
select is((select array_agg(forecast_cents) from public.forecast(6, '2030-03-10')),
  array[370000, 350000, 350000, 360000, 360000, 360000]::bigint[], 'months without a budget use the last one defined');
select is((select array_agg(budget_estimated) from public.forecast(3, '2030-03-10')),
  array[true, false, true], 'says when the budget is an estimate');
select is((select forecast_cents from public.forecast(1, '2029-12-10')), 500000::bigint, 'later budgets do not count');
select is((select budget_cents from public.forecast(6, '2030-03-10') where month = '2030-05-01'), 40000::bigint, 'budget of the month');
select is((select count(*) from public.forecast(99, '2030-03-10'))::int, 12, 'at most 12 months');

-- Notificações
insert into public.transactions (id, kind, amount_cents, occurred_on, category_id) values
  (gen_random_uuid(), 'expense', 8000, '2030-03-02', (select mercado from cat)),
  (gen_random_uuid(), 'expense', 10001, '2030-03-03', (select lazer from cat));
insert into public.savings_goals (id, name, target_cents, deadline_month) values
  ('00000000-0000-0000-0000-00000000f0a1', 'Reserva', 1000, null),
  ('00000000-0000-0000-0000-00000000f0a2', 'Viagem', 120000, '2030-12-01');
select public.goal_deposit(gen_random_uuid(), '00000000-0000-0000-0000-00000000f0a1', 1000, '2026-01-10');

reset role;
update public.savings_goals set created_at = '2030-01-15' where id = '00000000-0000-0000-0000-00000000f0a2';
set local role authenticated;

select is((select array_agg(kind) from public.notifications('2030-03-10')),
  array['late', 'due', 'budget_over', 'closing', 'budget_80', 'goal_behind', 'goal_reached'], 'one alert of each kind, most urgent first');
select is((select array_agg(key) from public.notifications('2030-03-10') where kind in ('late', 'due')),
  array['late:00000000-0000-0000-0000-00000000f002:2030-02', 'due:00000000-0000-0000-0000-00000000f002:2030-03'], 'stable keys');
select is((select count(*) from public.notifications('2030-03-08') where kind = 'due')::int, 0, 'four days before is too early');
select is((select count(*) from public.notifications('2030-03-31') where kind = 'due')::int, 0, 'nothing due in the next three days');
select is((select count(*) from public.notifications('2030-02-10') where kind = 'goal_behind')::int, 1, 'behind after one month without saving');

select public.mark_paid('00000000-0000-0000-0000-00000000f002', '2030-02-01', '2030-03-01', null);
select is((select count(*) from public.notifications('2030-03-10') where kind = 'late')::int, 0, 'paid item is not late');

-- Lidas: as chaves valem para o dia de hoje de verdade, então só a caixinha completa serve aqui.
select public.mark_notifications_read(array['goal_reached:00000000-0000-0000-0000-00000000f0a1', 'lixo']);
select public.mark_notifications_read(array['goal_reached:00000000-0000-0000-0000-00000000f0a1']);
select is((select array_agg(key) from public.notification_reads),
  array['goal_reached:00000000-0000-0000-0000-00000000f0a1'], 'unknown keys are ignored');
select is((select count(*) from public.notifications('2030-03-10') where kind = 'goal_reached')::int, 0, 'read alert does not come back');
select throws_ok($$ insert into public.notification_reads (key) values ('lixo') $$, '42501', null, 'no direct insert of unknown keys');

reset role;
insert into public.month_closings (user_id, month, status) values
  ('00000000-0000-0000-0000-0000000000f1', '2030-02-01', 'closed');
set local role authenticated;
select is((select count(*) from public.notifications('2030-03-10') where kind = 'closing')::int, 0, 'closed month has no alert');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000f2","role":"authenticated"}';
select is((select count(*) from public.notifications('2030-03-10'))::int, 0, 'other user sees no alerts');
select is((select count(*) from public.notification_reads)::int, 0, 'other user sees no reads');

select * from finish();
rollback;
