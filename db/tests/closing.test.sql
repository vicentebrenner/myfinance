begin;
select plan(24);

insert into neon_auth."user" (id, email) values
  ('00000000-0000-0000-0000-0000000000e1', 'e1@test.local'),
  ('00000000-0000-0000-0000-0000000000e2', 'e2@test.local');

select ok((select relrowsecurity from pg_class where oid = 'public.closing_adjustments'::regclass), 'RLS enabled');

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000e1","role":"authenticated"}';

create temp table cat as
  select (select id from public.categories where name = 'Mercado') as mercado,
         (select id from public.categories where name = 'Lazer') as lazer;

select public.set_budget((select mercado from cat), '2025-01-01', 40000);
insert into public.transactions (id, kind, amount_cents, occurred_on, category_id) values
  (gen_random_uuid(), 'income', 500000, '2025-01-05', null),
  (gen_random_uuid(), 'expense', 30000, '2025-01-10', (select mercado from cat)),
  (gen_random_uuid(), 'expense', 5000, '2025-01-12', (select lazer from cat));

select throws_ok(
  format($$ select public.close_month(%L, '[]') $$, date_trunc('month', public.today_sp())::date),
  'closing_not_available', 'current month cannot be closed');
select throws_ok($$ select public.close_month('2025-01-15', '[]') $$,
  'closing_not_available', 'month must start on day 1');
select throws_ok($$ insert into public.month_closings (month, status) values ('2025-02-01', 'closed') $$,
  '42501', null, 'no direct insert');

-- Cenário 7: total informado é fixo; lançamento adicionado depois não soma duas vezes.
select lives_ok(format($$ select public.close_month('2025-01-01',
  '[{"category_id":"%s","informed_total_cents":50000}]') $$, (select mercado from cat)), 'close with adjustment');
select is((select launched_at_closing_cents from public.closing_adjustments), 30000::bigint,
  'launched at closing kept for reference');
select is((select variable_cents from public.month_summary('2025-01-01')), 55000::bigint,
  'V = informed 500 + Lazer 50');

insert into public.transactions (id, kind, amount_cents, occurred_on, category_id) values
  (gen_random_uuid(), 'expense', 10000, '2025-01-20', (select mercado from cat)),
  (gen_random_uuid(), 'expense', 2000, '2025-01-21', (select lazer from cat));

select is((select variable_cents from public.month_summary('2025-01-01')), 57000::bigint,
  'later Mercado entry not added; confirmed Lazer stays live');
select is((select realized_cents from public.month_summary('2025-01-01')), 443000::bigint,
  'realized uses the considered total');
select is((select launched_cents from public.month_spending('2025-01-01') where category_id = (select mercado from cat)),
  40000::bigint, 'launched is live');
select is((select considered_cents from public.month_spending('2025-01-01') where category_id = (select mercado from cat)),
  50000::bigint, 'considered is the informed total');
select ok((select adjusted from public.month_spending('2025-01-01') where category_id = (select mercado from cat)),
  'Mercado is adjusted');
select is((select status from public.budget_status('2025-01-01') where category_id = (select mercado from cat)),
  'over', 'budget uses the considered total');
select is((select count(*) from public.transactions where occurred_on < '2025-02-01')::int, 5,
  'closing never touches transactions');

-- Cenário 8: reabrir volta para o lançado e guarda o informado.
select lives_ok($$ select public.reopen_month('2025-01-01') $$, 'reopen');
select is((select variable_cents from public.month_summary('2025-01-01')), 47000::bigint, 'V back to launched');
select is((select informed_cents from public.month_spending('2025-01-01') where category_id = (select mercado from cat)),
  50000::bigint, 'informed kept to prefill the next closing');
select ok(not (select adjusted from public.month_spending('2025-01-01') where category_id = (select mercado from cat)),
  'not adjusted after reopening');
select throws_ok($$ select public.reopen_month('2025-01-01') $$, 'P0002', null, 'reopen twice fails');
select lives_ok($$ select public.close_month('2025-01-01') $$, 'close again confirming everything');
select is((select count(*) from public.closing_adjustments)::int, 0, 'old adjustments replaced');

-- Histórico: saldo acumulado da sobra realizada.
insert into public.transactions (id, kind, amount_cents, occurred_on, category_id) values
  (gen_random_uuid(), 'income', 10000, '2025-03-05', null);
select is((select array_agg(accumulated_cents order by month) from public.month_history('2025-03-01')),
  array[453000, 453000, 463000]::bigint[], 'accumulated across months, empty month included');
select is((select row(budget_count, over_count, closing_status)::text from public.month_history('2025-03-01')
  where month = '2025-01-01'), '(1,0,closed)', 'history shows budget result and closing');

-- Isolamento: outro usuário não vê nem fecha usando a categoria alheia.
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000e2","role":"authenticated"}';
select throws_ok(format($$ select public.close_month('2025-01-01',
  '[{"category_id":"%s","informed_total_cents":1}]') $$, (select mercado from cat)),
  '23503', null, 'foreign category refused');

select * from finish();
rollback;
