begin;
select plan(18);

insert into neon_auth."user" (id, email) values
  ('00000000-0000-0000-0000-0000000000d1', 'd1@test.local'),
  ('00000000-0000-0000-0000-0000000000d2', 'd2@test.local');

create temp table backup (data jsonb);
grant select on backup to authenticated;
insert into backup values ('{
  "profiles": [{"currency": "EUR"}],
  "categories": [
    {"id": "10000000-0000-0000-0000-000000000001", "name": "mercado", "sort_order": 1, "archived_at": null, "color": "green", "icon": "cart"},
    {"id": "10000000-0000-0000-0000-000000000002", "name": "Pets", "sort_order": 12, "archived_at": null, "color": "blue", "icon": "tag"}],
  "transactions": [
    {"id": "20000000-0000-0000-0000-000000000001", "kind": "expense", "amount_cents": 4590, "category_id": "10000000-0000-0000-0000-000000000001", "occurred_on": "2026-12-01", "description": "feira"},
    {"id": "20000000-0000-0000-0000-000000000002", "kind": "income", "amount_cents": 100000, "category_id": null, "occurred_on": "2026-12-02", "description": null}],
  "recurring_items": [{"id": "30000000-0000-0000-0000-000000000001", "kind": "expense", "schedule": "open_ended", "name": "Ração", "category_id": "10000000-0000-0000-0000-000000000002", "due_day": 5, "start_month": "2026-11-01", "end_month": null, "installments_total": null}],
  "recurring_amounts": [{"id": "31000000-0000-0000-0000-000000000001", "item_id": "30000000-0000-0000-0000-000000000001", "effective_month": "2026-11-01", "amount_cents": 8000}],
  "recurring_overrides": [{"item_id": "30000000-0000-0000-0000-000000000001", "month": "2026-12-01", "amount_cents": 9000}],
  "recurring_payments": [{"item_id": "30000000-0000-0000-0000-000000000001", "month": "2026-11-01", "paid_on": "2026-11-05"}],
  "budgets": [{"category_id": "10000000-0000-0000-0000-000000000001", "month": "2026-12-01", "amount_cents": 50000}],
  "savings_goals": [{"id": "40000000-0000-0000-0000-000000000001", "name": "Viagem", "target_cents": 100000, "deadline_month": null, "archived_at": null}],
  "savings_movements": [
    {"id": "41000000-0000-0000-0000-000000000001", "goal_id": "40000000-0000-0000-0000-000000000001", "kind": "deposit", "amount_cents": 3000, "occurred_on": "2026-12-01"},
    {"id": "41000000-0000-0000-0000-000000000002", "goal_id": "40000000-0000-0000-0000-000000000001", "kind": "withdrawal", "amount_cents": 1000, "occurred_on": "2026-12-02"}],
  "dismissed_charges": [{"key": "padaria"}],
  "month_closings": [{"month": "2026-11-01", "status": "closed"}],
  "closing_adjustments": [{"month": "2026-11-01", "category_id": "10000000-0000-0000-0000-000000000001", "informed_total_cents": 700, "launched_at_closing_cents": 500}]
}');

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000d1","role":"authenticated"}';

select is(public.restore_backup((select data from backup)),
  '{"transactions": 2, "recurring": 1, "goals": 1, "budgets": 1, "closings": 1}'::jsonb, 'says what came back');
select is((select count(*) from public.categories)::int, 13, 'joins categories by name and creates the missing one');
select is((select c.name from public.transactions t join public.categories c on c.id = t.category_id),
  'Mercado', 'the transaction points to the category of the account');
select is((select sum(amount_cents) from public.recurring_status('2026-12-01'))::int, 9000, 'fixed expenses keep the amount of the month');
select is((select count(*) from public.recurring_payments)::int, 1, 'and the payments');
select is((select balance_cents from public.goal_balances)::int, 2000, 'goals keep the balance');
select is((select informed_total_cents from public.closing_adjustments)::int, 700, 'closings keep the adjustments');
select is((select currency from public.profiles), 'EUR', 'an empty account takes the currency');
select is((select key from public.dismissed_charges), 'padaria', 'what is not a subscription stays so');

-- De novo, com uma linha apagada e outra mudada depois do backup.
delete from public.transactions where kind = 'income';
update public.transactions set amount_cents = 1;
select is(public.restore_backup((select data from backup)),
  '{"transactions": 1, "recurring": 0, "goals": 0, "budgets": 0, "closings": 0}'::jsonb, 'brings back only what is missing');
select is((select amount_cents from public.transactions where kind = 'expense')::int, 1, 'and does not touch what changed');

-- Os mesmos ids em outra conta.
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000d2","role":"authenticated"}';
select is(public.restore_backup((select data from backup)) ->> 'transactions', '2', 'works in another account');
select is(public.restore_backup((select data from backup)),
  '{"transactions": 0, "recurring": 0, "goals": 0, "budgets": 0, "closings": 0}'::jsonb, 'without duplicating there either');

select throws_ok($$ select public.restore_backup('[]') $$, '22023', 'invalid_backup', 'refuses another format');
select throws_ok($$ select public.restore_backup(jsonb_set((select data from backup) - 'savings_goals', '{savings_goals}',
  '[{"id": "40000000-0000-0000-0000-000000000009", "name": "x", "target_cents": 1}]')
  || '{"savings_movements": [{"id": "41000000-0000-0000-0000-000000000009", "goal_id": "40000000-0000-0000-0000-000000000009", "kind": "withdrawal", "amount_cents": 5, "occurred_on": "2026-12-02"}]}') $$,
  '22023', 'invalid_backup', 'refuses a goal below zero');
select throws_ok($$ select public.restore_backup('{"transactions": [
    {"id": "20000000-0000-0000-0000-000000000008", "kind": "income", "amount_cents": 5, "occurred_on": "2026-12-02"},
    {"id": "20000000-0000-0000-0000-000000000009", "kind": "income", "amount_cents": -5, "occurred_on": "2026-12-02"}]}') $$,
  '23514', null, 'refuses a broken row');
select is((select count(*) from public.transactions)::int, 2, 'and saves nothing of that file');

reset role;
select is((select count(*) from public.transactions where user_id = '00000000-0000-0000-0000-0000000000d1')::int, 2,
  'the first account stays as it was');

select * from finish();
rollback;
