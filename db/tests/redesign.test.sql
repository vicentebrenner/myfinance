begin;
select plan(33);

insert into neon_auth."user" (id, email) values
  ('00000000-0000-0000-0000-0000000000e1', 'e1@test.local'),
  ('00000000-0000-0000-0000-0000000000e2', 'e2@test.local');
insert into neon_auth.account ("accountId", "providerId", "userId", password, "updatedAt") values
  ('e1', 'credential', '00000000-0000-0000-0000-0000000000e1', 'hash', now()), ('e2', 'google', '00000000-0000-0000-0000-0000000000e2', null, now());
insert into neon_auth.session (token, "expiresAt", "createdAt", "updatedAt", "userId") values
  ('velha', now() + interval '7 days', now() - interval '6 minutes', now(), '00000000-0000-0000-0000-0000000000e1');

-- Cor e ícone das categorias.
select is((select color || ' ' || icon from public.categories
  where user_id = '00000000-0000-0000-0000-0000000000e1' and name = 'Mercado'), 'green cart', 'default look');
select is((select count(distinct color) from public.categories
  where user_id = '00000000-0000-0000-0000-0000000000e1')::int, 11, 'only one color repeats in the default categories');

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000e1","role":"authenticated"}';

insert into public.categories (id, name, sort_order) values ('00000000-0000-0000-0000-00000000e101', 'Violão', 12);
select isnt((select color from public.categories where name = 'Violão'), null, 'a new category gets a color');
select is((select icon from public.categories where name = 'Violão'), 'tag', 'and the generic icon');
select lives_ok($$ update public.categories set color = 'teal', icon = 'paw' where name = 'Violão' $$, 'color and icon change');
select throws_ok($$ update public.categories set color = 'neon' where name = 'Violão' $$, '23514', null, 'unknown color');
select throws_ok($$ update public.categories set icon = '<svg>' where name = 'Violão' $$, '23514', null, 'invalid icon');
update public.categories set name = 'Mercado novo' where name = 'Mercado';
select is((select color from public.categories where name = 'Mercado novo'), 'green', 'renaming keeps the color');

-- Moeda.
select is((select currency from public.profiles), 'BRL', 'BRL by default');
select lives_ok($$ update public.profiles set currency = 'USD', news_seen = 'v2' $$, 'currency changes');
select throws_ok($$ update public.profiles set currency = 'XXX' $$, '23514', null, 'unknown currency');

-- Corrigir movimentação.
insert into public.savings_goals (id, name, target_cents) values ('00000000-0000-0000-0000-00000000e201', 'Reserva', 100000);
select public.goal_deposit('00000000-0000-0000-0000-00000000e301', '00000000-0000-0000-0000-00000000e201', 50000, '2027-01-10');
select public.goal_withdraw('00000000-0000-0000-0000-00000000e302', '00000000-0000-0000-0000-00000000e201', 20000, '2027-01-11');
select lives_ok($$ select public.update_goal_movement('00000000-0000-0000-0000-00000000e301', 60000) $$, 'deposit 500 → 600');
select is((select balance_cents from public.goal_balances), 40000::bigint, 'balance follows');
select throws_ok($$ select public.update_goal_movement('00000000-0000-0000-0000-00000000e301', 19999) $$,
  'P0001', 'goal_negative', 'a smaller deposit cannot leave a negative balance');
select throws_ok($$ select public.update_goal_movement('00000000-0000-0000-0000-00000000e302', 60001) $$,
  'P0001', 'goal_negative', 'nor a bigger withdrawal');
select lives_ok($$ select public.update_goal_movement('00000000-0000-0000-0000-00000000e302', 60000) $$, 'down to zero is fine');
select throws_ok($$ select public.update_goal_movement('00000000-0000-0000-0000-00000000e301', 0) $$, null, null, 'zero is refused');

-- Comprometido até dezembro.
select public.create_recurring_item('00000000-0000-0000-0000-00000000e401', 'expense', 'open_ended', 'Internet',
  '2027-01-01', 10000, '00000000-0000-0000-0000-00000000e101');
select is((select total_cents from public.recurring_commitments('2027-10-01', '2027-12-01')), 30000::bigint, 'October to December');
select is((select total_cents from public.recurring_commitments('2027-12-01', '2027-12-01')), 10000::bigint, 'December alone');
select is((select total_cents from public.recurring_commitments('2027-01-01')), 120000::bigint, 'without an end: 12 months');

-- Renda recebida.
select public.create_recurring_item('00000000-0000-0000-0000-00000000e402', 'income', 'open_ended', 'Salário', '2027-01-01', 300000);
select is((select status from public.recurring_status('2027-01-01') where kind = 'income'), null, 'income starts unmarked');
select lives_ok($$ select public.mark_paid('00000000-0000-0000-0000-00000000e402', '2027-01-01', '2027-01-05') $$, 'income received');
select is((select status from public.recurring_status('2027-01-01') where kind = 'income'), 'paid', 'income is marked');
select is((select income_cents from public.month_summary('2027-01-01')), 300000::bigint, 'the surplus does not change');

-- Importação: entra junta e sai junta.
insert into public.transactions (id, kind, amount_cents, occurred_on, import_id) values
  (gen_random_uuid(), 'income', 100, '2027-03-01', '00000000-0000-0000-0000-00000000e501'),
  (gen_random_uuid(), 'income', 200, '2027-03-02', '00000000-0000-0000-0000-00000000e501'),
  (gen_random_uuid(), 'income', 300, '2027-03-03', null);

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000e2","role":"authenticated"}';
delete from public.transactions where import_id = '00000000-0000-0000-0000-00000000e501';
select throws_ok($$ select public.update_goal_movement('00000000-0000-0000-0000-00000000e301', 70000) $$,
  'P0002', null, 'B cannot change a movement of A');
select is(public.has_password(), false, 'Google account has no password');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000e1","role":"authenticated"}';
select is((select count(*) from public.transactions where import_id is not null)::int, 2, 'B cannot undo an import of A');
delete from public.transactions where import_id = '00000000-0000-0000-0000-00000000e501';
select is((select count(*) from public.transactions)::int, 1, 'undo removes only the import');

-- Excluir a conta pede a senha.
select is(public.has_password(), true, 'e-mail account has a password');
select throws_ok('select public.delete_my_account()', '28000', 'reauth_required', 'an old sign-in is not enough');
reset role;
insert into neon_auth.session (token, "expiresAt", "updatedAt", "userId") values
  ('nova', now() + interval '7 days', now(), '00000000-0000-0000-0000-0000000000e1');
set local role authenticated;
select lives_ok('select public.delete_my_account()', 'right after typing the password');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000e2","role":"authenticated"}';
select lives_ok('select public.delete_my_account()', 'Google account needs no password');
reset role;
select is((select count(*) from neon_auth."user" where id::text like '%0000000000e_')::int, 0, 'both are gone');

select * from finish();
rollback;
