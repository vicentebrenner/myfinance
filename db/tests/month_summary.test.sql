begin;
select plan(19);

insert into neon_auth."user" (id, email) values
  ('00000000-0000-0000-0000-0000000000d7', 'd7@test.local'),
  ('00000000-0000-0000-0000-0000000000d8', 'd8@test.local');

create function pg_temp.cat(p_name text) returns uuid language sql as $$
  select id from public.categories where user_id = '00000000-0000-0000-0000-0000000000d7' and name = p_name
$$;
select set_config('test.a_mercado', pg_temp.cat('Mercado')::text, true);
update public.categories set archived_at = now() where id = pg_temp.cat('Outros');

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000d7","role":"authenticated"}';

select public.create_recurring_item(gen_random_uuid(), 'income', 'open_ended', 'Salário', '2027-01-01', 500000);
select public.create_recurring_item(gen_random_uuid(), 'expense', 'open_ended', 'Aluguel', '2027-01-01', 100000,
  pg_temp.cat('Moradia'));
insert into public.transactions (id, kind, amount_cents, category_id, occurred_on) values
  (gen_random_uuid(), 'income', 20000, null, '2027-01-10'),
  (gen_random_uuid(), 'expense', 65000, pg_temp.cat('Mercado'), '2027-01-31'),
  (gen_random_uuid(), 'expense', 20000, pg_temp.cat('Lazer'), '2027-01-15'),
  (gen_random_uuid(), 'expense', 5000, pg_temp.cat('Transporte'), '2027-01-20'),
  (gen_random_uuid(), 'expense', 8000, pg_temp.cat('Saúde'), '2027-02-05');
select public.set_budget(pg_temp.cat('Mercado'), '2027-01-01', 50000);
select public.set_budget(pg_temp.cat('Lazer'), '2027-01-01', 50000);
select public.set_budget(pg_temp.cat('Saúde'), '2027-02-01', 10000);
select public.set_budget(pg_temp.cat('Educação'), '2027-02-01', 0);

select is((select income_cents from public.month_summary('2027-01-01')), 520000::bigint, 'R = income items + income entries');
select is((select fixed_cents from public.month_summary('2027-01-01')), 100000::bigint, 'F = fixed expenses');
select is((select variable_cents from public.month_summary('2027-01-01')), 90000::bigint, 'V = expense entries');
select is((select realized_cents from public.month_summary('2027-01-01')), 330000::bigint, 'realized = R - F - V');
-- Cenário 10: categoria estourada entra pelo gasto; abaixo do teto, entra o teto; sem teto, o gasto.
select is((select forecast_cents from public.month_summary('2027-01-01')), 300000::bigint,
  'forecast = R - F - sum of max(budget, spent)');
select is((select saved_cents + withdrawn_cents from public.month_summary('2027-01-01')), 0::bigint,
  'no savings in phase 1');
select is((select count(*) from public.month_summary('2026-06-01'))::int, 1, 'empty month still has one row');
select is((select income_cents + fixed_cents + variable_cents + realized_cents + forecast_cents
  from public.month_summary('2026-06-01')), 0::bigint, 'empty month is all zeros');

-- Cenário 6: lançamento de 31/01 (23h30 em São Paulo) conta em janeiro.
select is((select variable_cents from public.month_summary('2027-02-01')), 8000::bigint,
  'the 31st of January is not in February');
select is(public.today_sp('2027-02-01 02:30:00+00'), '2027-01-31'::date, '23h30 in São Paulo is still January');

select is((select status from public.budget_status('2027-01-01') where name = 'Mercado'), 'over', 'over budget');
select is((select budget_cents || '/' || spent_cents from public.budget_status('2027-01-01') where name = 'Mercado'),
  '50000/65000', 'budget and spent');
select is((select status from public.budget_status('2027-01-01') where name = 'Lazer'), 'ok', 'below 80%');
select is((select status || ' ' || spent_cents || ' ' || coalesce(budget_cents::text, 'null')
  from public.budget_status('2027-01-01') where name = 'Transporte'), 'none 5000 null', 'no budget');
select is((select status from public.budget_status('2027-02-01') where name = 'Saúde'), 'warning', '80% is a warning');
select is((select status from public.budget_status('2027-02-01') where name = 'Educação'), 'ok',
  'zero budget without spending is ok');
select is((select count(*) from public.budget_status('2027-01-01') where name = 'Outros')::int, 0,
  'archived category without budget or spending is hidden');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000d8","role":"authenticated"}';
select is((select income_cents + forecast_cents from public.month_summary('2027-01-01')), 0::bigint,
  'B sees nothing of A');
select is((select count(*) from public.budget_status('2027-01-01')
  where category_id = current_setting('test.a_mercado')::uuid)::int, 0, 'B does not get A categories');

select * from finish();
rollback;
