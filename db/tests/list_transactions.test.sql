begin;
select plan(15);

insert into neon_auth."user" (id, email) values
  ('00000000-0000-0000-0000-0000000000e1', 'e1@test.local'),
  ('00000000-0000-0000-0000-0000000000e2', 'e2@test.local');

create temp table ids (label text primary key, id uuid);
insert into ids values
  ('t1', '00000000-0000-0000-0000-0000000000f1'),
  ('t2', '00000000-0000-0000-0000-0000000000f2'),
  ('t3', '00000000-0000-0000-0000-0000000000f3'),
  ('t4', '00000000-0000-0000-0000-0000000000f4'),
  ('t5', '00000000-0000-0000-0000-0000000000f5'),
  ('feb', '00000000-0000-0000-0000-0000000000f6'),
  ('b', '00000000-0000-0000-0000-0000000000f7');
grant select on ids to authenticated;

insert into public.transactions (id, user_id, kind, amount_cents, category_id, occurred_on, description)
select i.id, '00000000-0000-0000-0000-0000000000e1', v.kind, v.amount, c.id, v.day::date, v.description
from (values
  ('t1', 'expense', 3000, 'Mercado', '2027-01-01', 'pizza 50%'),
  ('t2', 'expense', 1000, 'Lazer', '2027-01-15', 'pizza 500'),
  ('t3', 'expense', 2000, 'Mercado', '2027-01-15', 'axb'),
  ('t4', 'income', 50000, null, '2027-01-20', 'salário'),
  ('t5', 'expense', 4000, 'Mercado', '2027-01-31', null),
  ('feb', 'expense', 100, 'Mercado', '2027-02-01', null)
) as v(label, kind, amount, cat, day, description)
join ids i on i.label = v.label
left join public.categories c on c.name = v.cat and c.user_id = '00000000-0000-0000-0000-0000000000e1';

insert into public.transactions (id, user_id, kind, amount_cents, category_id, occurred_on)
select '00000000-0000-0000-0000-0000000000f7', '00000000-0000-0000-0000-0000000000e2', 'expense', 100, id, '2027-01-10'
from public.categories where user_id = '00000000-0000-0000-0000-0000000000e2' and name = 'Mercado';

insert into public.transactions (id, user_id, kind, amount_cents, occurred_on, description) values
  (gen_random_uuid(), '00000000-0000-0000-0000-0000000000e1', 'income', 1, '2027-04-01', 'pasta C:\docs'),
  (gen_random_uuid(), '00000000-0000-0000-0000-0000000000e1', 'income', 1, '2027-04-02', 'sem barra');

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000e1","role":"authenticated"}';

select is(array(select id from public.list_transactions('2027-01-01', '2027-01-31')),
  array(select id from ids where label in ('t5', 't4', 't3', 't2', 't1') order by
    array_position(array['t5','t4','t3','t2','t1'], label)),
  'January, newest first, same day by id desc, includes the 31st, excludes Feb and B');

select is(array(select id from public.list_transactions('2027-01-01', '2027-01-31', p_limit => 2,
  p_after_date => '2027-01-20', p_after_id => (select id from ids where label = 't4'))),
  array(select id from ids where label in ('t3', 't2') order by label desc),
  'cursor continues after the last row of the previous page');

select is(array(select amount_cents from public.list_transactions('2027-01-01', '2027-01-31',
  p_sort => 'amount_asc')), array[1000::bigint, 2000, 3000, 4000, 50000], 'amount ascending');
select is(array(select amount_cents from public.list_transactions('2027-01-01', '2027-01-31',
  p_sort => 'amount_desc', p_after_amount => 4000, p_after_id => (select id from ids where label = 't5'))),
  array[3000::bigint, 2000, 1000], 'amount descending with cursor');
select is(array(select occurred_on from public.list_transactions('2027-01-01', '2027-01-31',
  p_sort => 'date_asc', p_limit => 2)), array['2027-01-01'::date, '2027-01-15'], 'date ascending');

select is(array(select id from public.list_transactions('2027-01-01', '2027-01-31', p_kind => 'income')),
  array(select id from ids where label = 't4'), 'filter by kind');
select is((select count(*) from public.list_transactions('2027-01-01', '2027-01-31',
  p_category_id => (select id from public.categories where name = 'Mercado')))::int, 3, 'filter by category');

select is(array(select description from public.list_transactions('2027-01-01', '2027-01-31', p_search => '50%')),
  array['pizza 50%'], 'percent sign is literal');
select is_empty($$ select 1 from public.list_transactions('2027-01-01', '2027-01-31', p_search => 'a_b') $$,
  'underscore is literal');
select is(array(select description from public.list_transactions('2027-04-01', '2027-04-30', p_search => '\')),
  array['pasta C:\docs'], 'backslash is literal');
select is(array(select description from public.list_transactions('2027-04-01', '2027-04-30', p_search => 'C:\d')),
  array['pasta C:\docs'], 'backslash followed by a letter is literal');
select is((select count(*) from public.list_transactions('2027-01-01', '2027-01-31', p_search => 'PIZZA'))::int,
  2, 'search ignores case');
select is((select count(*) from public.list_transactions('2027-01-01', '2027-01-31', p_search => ''))::int,
  5, 'empty search returns everything');

select throws_ok($$ select * from public.list_transactions('2027-01-01', '2027-01-31', p_sort => 'x') $$,
  '22023', null, 'unknown sort is rejected');

reset role;
insert into public.transactions (id, user_id, kind, amount_cents, occurred_on)
select gen_random_uuid(), '00000000-0000-0000-0000-0000000000e1', 'income', 1, '2027-03-01'
from generate_series(1, 120);
set local role authenticated;
select is((select count(*) from public.list_transactions('2027-03-01', '2027-03-31', p_limit => 1000))::int,
  100, 'page size is capped at 100');

select * from finish();
rollback;
