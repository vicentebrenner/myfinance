begin;
select plan(8);

insert into neon_auth."user" (id, email) values
  ('00000000-0000-0000-0000-0000000000c8', 'c8@test.local'),
  ('00000000-0000-0000-0000-0000000000d8', 'd8@test.local');
select set_config('test.cat', (select id::text from public.categories
  where user_id = '00000000-0000-0000-0000-0000000000c8' and name = 'Contas'), true);
select set_config('test.cat2', (select id::text from public.categories
  where user_id = '00000000-0000-0000-0000-0000000000c8' and name = 'Mercado'), true);

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000c8","role":"authenticated"}';

select public.create_recurring_item('00000000-0000-0000-0000-00000000c801', 'expense', 'open_ended', 'Aluguel',
  '2027-01-01', 100000, current_setting('test.cat')::uuid, 10::smallint);

select lives_ok($$ select public.update_recurring_item('00000000-0000-0000-0000-00000000c801', 'Aluguel novo',
  current_setting('test.cat2')::uuid, 12::smallint) $$, 'updates name, category and day without amount');
select is((select row(name, category_id, due_day)::text from public.recurring_items
  where id = '00000000-0000-0000-0000-00000000c801'),
  row('Aluguel novo', current_setting('test.cat2')::uuid, 12::smallint)::text, 'identity saved');
select is(public.recurring_month_amount('00000000-0000-0000-0000-00000000c801', '2027-03-01'), 100000::bigint,
  'amount untouched');

select lives_ok($$ select public.update_recurring_item('00000000-0000-0000-0000-00000000c801', 'Aluguel',
  current_setting('test.cat')::uuid, null, '2027-03-01', 120000, 'from_now') $$, 'name and amount together');
select is(public.recurring_month_amount('00000000-0000-0000-0000-00000000c801', '2027-03-01'), 120000::bigint,
  'amount from March');

-- Um passo falhou: nada muda (o nome não fica salvo sem o valor).
select throws_ok($$ select public.update_recurring_item('00000000-0000-0000-0000-00000000c801', 'Outro nome',
  current_setting('test.cat')::uuid, null, '2026-01-01', 1, 'from_now') $$, '22023', null,
  'month before the start is refused');
select is((select name from public.recurring_items where id = '00000000-0000-0000-0000-00000000c801'), 'Aluguel',
  'name rolled back with the failed amount');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000d8","role":"authenticated"}';
select throws_ok($$ select public.update_recurring_item('00000000-0000-0000-0000-00000000c801', 'X', null, null) $$,
  'P0002', null, 'missing or foreign item is not found');

select * from finish();
rollback;
