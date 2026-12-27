begin;
select plan(10);

insert into neon_auth."user" (id, email) values
  ('00000000-0000-0000-0000-0000000000a7', 'a7@test.local'),
  ('00000000-0000-0000-0000-0000000000a8', 'a8@test.local');
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a7","role":"authenticated"}';

create temp table cat as select id from public.categories where name = 'Lazer';
insert into public.transactions (id, kind, amount_cents, occurred_on, category_id, description, warranty_until) values
  ('00000000-0000-0000-0000-00000000a701', 'expense', 250000, '2030-01-10', (select id from cat), 'Fone', '2031-01-10'),
  ('00000000-0000-0000-0000-00000000a702', 'expense', 9000, '2030-01-10', (select id from cat), null, '2031-01-20');

select is((select array_agg(name) from public.notifications('2030-12-15') where kind = 'warranty'),
  array['Fone'], 'warns 30 days before');
select is((select array_agg(name) from public.notifications('2031-01-10') where kind = 'warranty'),
  array['Fone', 'Lazer'], 'until the last day, with the category when there is no description');
select is((select array_agg(name) from public.notifications('2031-01-11') where kind = 'warranty'),
  array['Lazer'], 'and not after it');
select is((select key from public.notifications('2030-12-15') where kind = 'warranty'),
  'warranty:00000000-0000-0000-0000-00000000a701:2031-01-10', 'the key has the date');
select is((select warranty_until from public.list_transactions('2030-01-01', '2030-01-31', p_search => 'Fone')),
  '2031-01-10'::date, 'the list brings the warranty');
select throws_ok($$ update public.transactions set warranty_until = '2030-01-09' $$, '23514', null, 'not before the purchase');
select throws_ok($$ insert into public.transactions (id, kind, amount_cents, occurred_on, warranty_until)
  values (gen_random_uuid(), 'income', 100, '2030-01-10', '2031-01-10') $$, '23514', null, 'only for expenses');

select public.restore_backup('{"categories": [{"id": "10000000-0000-0000-0000-0000000000a7", "name": "Lazer", "sort_order": 1}],
  "transactions": [{"id": "20000000-0000-0000-0000-0000000000a7", "kind": "expense", "amount_cents": 5, "category_id": "10000000-0000-0000-0000-0000000000a7", "occurred_on": "2030-02-01", "warranty_until": "2030-05-01"}]}');
select is((select warranty_until from public.transactions where occurred_on = '2030-02-01'), '2030-05-01'::date,
  'the backup brings it back');

reset role;
select set_config('myfinance.uid', '00000000-0000-0000-0000-0000000000a7', true);
select is((select count(*) from jsonb_array_elements(private.my_alerts('2030-12-15')) a where a ->> 'kind' = 'warranty')::int, 1,
  'goes to the phone too');
select set_config('myfinance.uid', '', true);
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a8","role":"authenticated"}';
select is((select count(*) from public.notifications('2030-12-15') where kind = 'warranty')::int, 0, 'other user sees nothing');

select * from finish();
rollback;
