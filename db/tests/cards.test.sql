begin;
select plan(31);

insert into neon_auth."user" (id, email) values
  ('00000000-0000-0000-0000-0000000000c1', 'c1@test.local'),
  ('00000000-0000-0000-0000-0000000000c2', 'c2@test.local');

select is(private.next_closing('2030-01-09', 10), '2030-01-10'::date, 'before the closing: this bill');
select is(private.next_closing('2030-01-10', 10), '2030-02-10'::date, 'on the closing day: next bill');
select is(private.next_closing('2030-01-31', 30), '2030-02-28'::date, 'a short month closes on its last day');
select is(private.next_closing('2030-02-28', 30), '2030-03-30'::date, 'and the next one goes back to the day');
select is(private.next_closing('2030-12-20', 15), '2031-01-15'::date, 'crosses the year');

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000c1","role":"authenticated"}';
insert into public.cards (id, name, closing_day, due_day) values
  ('00000000-0000-0000-0000-00000000ca01', 'Azul', 25, 5),
  ('00000000-0000-0000-0000-00000000ca02', 'Verde', 3, 10);
reset role;
update public.cards set created_at = '2030-01-01 12:00+00';
set local role authenticated;

select is((select count(*) from public.card_bills('2030-01-10'))::int, 2, 'each card starts with its open bill');
select results_eq(
  $$ select month, starts_on, closes_on, due_on, status from public.card_bills('2030-01-10') order by due_on $$,
  $$ values ('2030-02-01'::date, '2029-12-25'::date, '2030-01-25'::date, '2030-02-05'::date, 'open'),
            ('2030-02-01'::date, '2030-01-03'::date, '2030-02-03'::date, '2030-02-10'::date, 'open') $$,
  'due in the next month or in the same one');

insert into public.transactions (id, kind, amount_cents, category_id, occurred_on, description, card_id, purchase_id)
select v.id::uuid, v.kind, v.cents, case v.kind when 'expense' then c.id end, v.day::date, v.text, '00000000-0000-0000-0000-00000000ca01', null
from (values
  ('00000000-0000-0000-0000-00000000cb01', 'expense', 10000, '2030-01-20', 'Mercado'),
  ('00000000-0000-0000-0000-00000000cb02', 'income', 2500, '2030-01-21', 'Estorno'),
  ('00000000-0000-0000-0000-00000000cb03', 'expense', 7000, '2030-01-25', 'Cinema'),
  ('00000000-0000-0000-0000-00000000cb04', 'expense', 3000, '2029-11-10', 'Antiga')
) v(id, kind, cents, day, text), public.categories c where c.name = 'Mercado';

create function pg_temp.bill(p_month date, p_today date) returns text language sql as $$
  select total_cents || ' ' || purchases || ' ' || status from public.card_bills(p_today)
  where card_id = '00000000-0000-0000-0000-00000000ca01' and month = p_month
$$;
select is(pg_temp.bill('2030-02-01', '2030-01-22'), '7500 2 open', 'a refund lowers the bill');
select is(pg_temp.bill('2030-03-01', '2030-01-25'), '7000 1 open', 'the closing day goes to the next bill');
select is(pg_temp.bill('2030-02-01', '2030-01-25'), '7500 2 closed', 'closes on the closing day');
select is(pg_temp.bill('2030-02-01', '2030-02-06'), '7500 2 late', 'late after the due date');
select is(pg_temp.bill('2029-12-01', '2030-02-06'), '3000 1 past', 'a bill from before the card is not late');

select is((select variable_cents from public.month_summary('2030-01-01')), 17000::bigint, 'purchases count in their month');
select is((select variable_cents from public.month_summary('2030-02-01')), 0::bigint, 'the bill does not count again');

create function pg_temp.alerts(p_today date) returns text language sql as $$
  select coalesce(string_agg(kind || ' ' || name || ' ' || amount_cents, ','), '') from public.notifications(p_today) where kind like 'card%'
$$;
select is(pg_temp.alerts('2030-02-01'), '', 'quiet more than 3 days before');
select is(pg_temp.alerts('2030-02-02'), 'card_due Azul 7500', 'warns 3 days before');
select is(pg_temp.alerts('2030-02-06'), 'card_late Azul 7500', 'warns when late');
insert into public.card_payments (card_id, month, paid_on, amount_cents)
values ('00000000-0000-0000-0000-00000000ca01', '2030-01-01', '2030-02-05', 7500);
select is(pg_temp.bill('2030-02-01', '2030-02-06') || pg_temp.alerts('2030-02-06'), '7500 2 paid', 'paid and quiet');

-- Mudar o vencimento não troca a fatura paga: agora a que fechou em 25/01 vence em 28/01.
update public.cards set due_day = 28 where name = 'Azul';
select is(pg_temp.bill('2030-01-01', '2030-02-06'), '7500 2 paid', 'the paid bill stays paid with a later due day');
select is(pg_temp.bill('2030-02-01', '2030-02-06'), '7000 1 open', 'and the open one stays open');
update public.cards set due_day = 5 where name = 'Azul';
select is(pg_temp.bill('2030-02-01', '2030-02-06') || pg_temp.alerts('2030-02-06'), '7500 2 paid', 'the same going back');
insert into public.transactions (id, kind, amount_cents, category_id, occurred_on, card_id)
select '00000000-0000-0000-0000-00000000cb05', 'expense', 999, id, '2030-01-15', '00000000-0000-0000-0000-00000000ca01'
from public.categories where name = 'Mercado';
select is(pg_temp.bill('2030-02-01', '2030-02-06'), '8499 3 paid', 'a purchase added later keeps the bill paid');
select is((select total_cents - paid_cents from public.card_bills('2030-02-06') where status = 'paid'), 999::bigint,
  'and shows how much came after');
delete from public.transactions where id = '00000000-0000-0000-0000-00000000cb05';

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000c2","role":"authenticated"}';
select is((select count(*) from public.cards)::int + (select count(*) from public.card_bills())::int
  + (select count(*) from public.card_payments)::int, 0, 'B sees nothing of A');
select throws_ok($$ insert into public.transactions (id, kind, amount_cents, occurred_on, card_id)
  values (gen_random_uuid(), 'income', 100, '2030-01-01', '00000000-0000-0000-0000-00000000ca01') $$,
  '23503', null, 'B cannot use the card of A');
select throws_ok($$ insert into public.card_payments (card_id, month, paid_on)
  values ('00000000-0000-0000-0000-00000000ca01', '2030-05-01', '2030-05-01') $$,
  '23503', null, 'B cannot pay the bill of A');

-- Backup de A numa conta nova.
select lives_ok($$ select public.restore_backup(jsonb_build_object(
  'categories', '[]'::jsonb,
  'cards', '[{"id":"00000000-0000-0000-0000-00000000ca01","name":"Azul","closing_day":25,"due_day":5,"created_at":"2030-01-01T12:00:00Z"}]'::jsonb,
  'card_payments', '[{"card_id":"00000000-0000-0000-0000-00000000ca01","month":"2030-02-01","paid_on":"2030-02-05"}]'::jsonb,
  'transactions', '[{"id":"00000000-0000-0000-0000-00000000cb02","kind":"income","amount_cents":2500,"occurred_on":"2030-01-21","card_id":"00000000-0000-0000-0000-00000000ca01","external_id":"x"}]'::jsonb)) $$,
  'restores cards');
select results_eq($$ select c.name, t.external_id, p.paid_on from public.transactions t
  join public.cards c on c.id = t.card_id join public.card_payments p on p.card_id = c.id $$,
  $$ values ('Azul', 'x', '2030-02-05'::date) $$, 'with the purchase, the bank code and the payment');
select is((select count(*) from public.cards where id = '00000000-0000-0000-0000-00000000ca01')::int, 0, 'as a new card');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000c1","role":"authenticated"}';
delete from public.cards where id = '00000000-0000-0000-0000-00000000ca01';
select is((select count(*) from public.transactions where card_id is null)::int, 4, 'deleting the card keeps the purchases');
select is((select count(*) from public.card_payments)::int, 0, 'and drops its payments');

select * from finish();
rollback;
