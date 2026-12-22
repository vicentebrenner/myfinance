begin;
select plan(10);

insert into neon_auth."user" (id, email) values
  ('00000000-0000-0000-0000-0000000000a1', 'a1@test.local'),
  ('00000000-0000-0000-0000-0000000000b1', 'b1@test.local');

-- A tem lançamento numa categoria: a cascata tem que apagar os dois sem erro de chave estrangeira.
insert into public.transactions (id, user_id, kind, amount_cents, category_id, occurred_on)
select gen_random_uuid(), user_id, 'expense', 100, id, '2027-01-10'
from public.categories where user_id = '00000000-0000-0000-0000-0000000000a1' and name = 'Mercado';

-- A tem teto de orçamento numa categoria.
insert into public.budgets (user_id, category_id, month, amount_cents)
select user_id, id, '2027-01-01', 50000
from public.categories where user_id = '00000000-0000-0000-0000-0000000000a1' and name = 'Mercado';

-- A tem fixo com versão, ajuste e pagamento: tudo sai na cascata.
insert into public.recurring_items (id, user_id, kind, schedule, name, category_id, start_month)
select '00000000-0000-0000-0000-00000000a1f1', user_id, 'expense', 'open_ended', 'Internet', id, '2027-01-01'
from public.categories where user_id = '00000000-0000-0000-0000-0000000000a1' and name = 'Contas';
insert into public.recurring_amounts (user_id, item_id, effective_month, amount_cents)
values ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-00000000a1f1', '2027-01-01', 9990);
insert into public.recurring_overrides (user_id, item_id, month, amount_cents)
values ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-00000000a1f1', '2027-02-01', 0);
insert into public.recurring_payments (user_id, item_id, month, paid_on)
values ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-00000000a1f1', '2027-01-01', '2027-01-10');

set local role anonymous;
select throws_ok('select public.delete_my_account()', '42501', null, 'anon cannot delete accounts');

reset role;
set local role authenticated;
set local request.jwt.claims = '{"role":"authenticated"}';
select throws_ok('select public.delete_my_account()', 'P0001', 'not signed in',
  'without a user id the function refuses');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}';
select lives_ok('select public.delete_my_account()', 'A deletes own account');

reset role;
select is((select count(*) from neon_auth."user" where id = '00000000-0000-0000-0000-0000000000a1')::int, 0,
  'A is gone from neon_auth."user"');
select is((select count(*) from public.profiles where user_id = '00000000-0000-0000-0000-0000000000a1')::int, 0,
  'A profile went with the cascade');
select is((select count(*) from public.categories where user_id = '00000000-0000-0000-0000-0000000000a1')::int, 0,
  'A categories went with the cascade');
select is((select count(*) from public.transactions where user_id = '00000000-0000-0000-0000-0000000000a1')::int, 0,
  'A transactions went with the cascade');
select is((select count(*) from public.recurring_items where user_id = '00000000-0000-0000-0000-0000000000a1')
  + (select count(*) from public.recurring_amounts where user_id = '00000000-0000-0000-0000-0000000000a1')
  + (select count(*) from public.recurring_overrides where user_id = '00000000-0000-0000-0000-0000000000a1')
  + (select count(*) from public.recurring_payments where user_id = '00000000-0000-0000-0000-0000000000a1'),
  0::bigint, 'A recurring rows went with the cascade');
select is((select count(*) from public.budgets where user_id = '00000000-0000-0000-0000-0000000000a1')::int, 0,
  'A budgets went with the cascade');
select is((select count(*) from public.profiles where user_id = '00000000-0000-0000-0000-0000000000b1')::int, 1,
  'B is untouched');

select * from finish();
rollback;
