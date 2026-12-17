begin;
select plan(24);

-- d1..d4: anônimos; d5: conta real; d6: anônimo velho; d7: anônimo recente.
insert into auth.users (id, email, is_anonymous, created_at) values
  ('00000000-0000-0000-0000-0000000000d1', null, true, now()),
  ('00000000-0000-0000-0000-0000000000d2', null, true, now()),
  ('00000000-0000-0000-0000-0000000000d3', null, true, now()),
  ('00000000-0000-0000-0000-0000000000d4', null, true, now()),
  ('00000000-0000-0000-0000-0000000000d5', 'd5@test.local', false, now() - interval '30 days'),
  ('00000000-0000-0000-0000-0000000000d6', null, true, now() - interval '25 hours'),
  ('00000000-0000-0000-0000-0000000000d7', null, true, now() - interval '1 hour');

create function pg_temp.claims(p_user text, p_anon boolean) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated',
    'is_anonymous', p_anon)::text, true)
$$;

select ok(exists (select 1 from cron.job where jobname = 'cleanup-anonymous-users'
  and schedule = '0 * * * *'), 'hourly cleanup is scheduled');
select ok(not has_function_privilege('authenticated', 'public.cleanup_anonymous_users()', 'execute'),
  'authenticated cannot run the cleanup');
select ok(not has_function_privilege('anon', 'public.seed_demo_data(date)', 'execute'),
  'anon cannot run the seed');

set local role authenticated;

-- Conta real não recebe dados fictícios.
select pg_temp.claims('00000000-0000-0000-0000-0000000000d5', false);
select throws_ok($$ select public.seed_demo_data() $$, 'P0001', 'not_anonymous', 'real account is refused');
select is((select count(*) from public.transactions)::int, 0, 'real account got nothing');

-- Anônimo: seed completo.
select pg_temp.claims('00000000-0000-0000-0000-0000000000d1', true);
select lives_ok($$ select public.seed_demo_data() $$, 'anonymous seed runs');
select ok((select onboarding_done from public.profiles), 'onboarding is done');
select is((select count(distinct date_trunc('month', occurred_on)) from public.transactions)::int, 3,
  'transactions in 3 months');
select ok((select count(*) from public.recurring_items where kind = 'expense') >= 4, 'at least 4 fixed costs');
select is((select count(*) from public.recurring_items where schedule = 'installment')::int, 1, 'one installment');
select is((select count(*) from public.recurring_items where kind = 'income')::int, 1, 'one recurring income');
select is((select count(*) from public.budgets)::int, 9, '3 budgets in 3 months');
select ok((select income_cents from public.month_summary(date_trunc('month', public.today_sp())::date)) > 0,
  'current month has income');
select ok(not exists (select 1 from public.transactions where occurred_on > public.today_sp()),
  'nothing in the future');

select set_config('test.d1_count', (select count(*) from public.transactions)::text, true);
select lives_ok($$ select public.seed_demo_data() $$, 'second call runs');
select is((select count(*) from public.transactions)::int, current_setting('test.d1_count')::int,
  'second call adds nothing');

-- Seed no primeiro e no último dia do mês.
select pg_temp.claims('00000000-0000-0000-0000-0000000000d2', true);
select public.seed_demo_data('2027-01-01');
select ok(not exists (select 1 from public.transactions where occurred_on > '2027-01-01'),
  'day 1: nothing after today');
select pg_temp.claims('00000000-0000-0000-0000-0000000000d3', true);
select public.seed_demo_data('2027-01-31');
select ok(not exists (select 1 from public.transactions where occurred_on > '2027-01-31'),
  'day 31: nothing after today');

-- Limites da conta anônima.
select pg_temp.claims('00000000-0000-0000-0000-0000000000d4', true);
insert into public.transactions (id, kind, amount_cents, occurred_on)
select gen_random_uuid(), 'income', 100, '2027-01-10' from generate_series(1, 300);
select throws_ok($$ insert into public.transactions (id, kind, amount_cents, occurred_on)
  values (gen_random_uuid(), 'income', 100, '2027-01-10') $$, 'P0001', 'demo_limit', 'transaction 301 refused');
select public.create_recurring_item(gen_random_uuid(), 'income', 'open_ended', 'Renda ' || n, '2027-01-01', 100)
from generate_series(1, 30) n;
select throws_ok($$ select public.create_recurring_item(gen_random_uuid(), 'income', 'open_ended', 'Mais',
  '2027-01-01', 100) $$, 'P0001', 'demo_limit', 'recurring 31 refused');

select pg_temp.claims('00000000-0000-0000-0000-0000000000d5', false);
insert into public.transactions (id, kind, amount_cents, occurred_on)
select gen_random_uuid(), 'income', 100, '2027-01-10' from generate_series(1, 301);
select is((select count(*) from public.transactions)::int, 301, 'real account has no limit');

-- Limpeza: dados no anônimo velho e no recente.
select pg_temp.claims('00000000-0000-0000-0000-0000000000d6', true);
select public.seed_demo_data();
select pg_temp.claims('00000000-0000-0000-0000-0000000000d7', true);
select public.seed_demo_data();

reset role;
select is(public.cleanup_anonymous_users(), 1, 'one old anonymous user removed');
select ok(exists (select 1 from auth.users where id = '00000000-0000-0000-0000-0000000000d7')
  and exists (select 1 from auth.users where id = '00000000-0000-0000-0000-0000000000d5'),
  'recent anonymous and real account stay');

create function pg_temp.rows_left(p_user uuid) returns bigint language plpgsql as $$
declare
  t record;
  n bigint;
  total bigint := 0;
begin
  for t in select table_name from information_schema.columns
    where table_schema = 'public' and column_name = 'user_id' loop
    execute format('select count(*) from public.%I where user_id = $1', t.table_name) into n using p_user;
    total := total + n;
  end loop;
  return total;
end;
$$;
select is(pg_temp.rows_left('00000000-0000-0000-0000-0000000000d6'), 0::bigint,
  'no row of the old anonymous user in any table');

select * from finish();
rollback;
