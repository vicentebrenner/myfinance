begin;
select plan(19);

insert into neon_auth."user" (id, email) values
  ('00000000-0000-0000-0000-0000000000c1', 'c1@test.local'),
  ('00000000-0000-0000-0000-0000000000c2', 'c2@test.local');

select is(
  (select array_agg(name order by sort_order) from public.categories
    where user_id = '00000000-0000-0000-0000-0000000000c1'),
  array['Assinaturas','Contas','Impostos','Educação','Lazer','Moradia','Mercado','Alimentação',
        'Saúde','Transporte','Compras','Outros'],
  'new user gets the 12 default categories in order');
select is(
  (select array_agg(sort_order order by sort_order) from public.categories
    where user_id = '00000000-0000-0000-0000-0000000000c1'),
  array[1,2,3,4,5,6,7,8,9,10,11,12], 'default sort_order is 1..12');

select public.seed_default_categories('00000000-0000-0000-0000-0000000000c1');
select is((select count(*) from public.categories
  where user_id = '00000000-0000-0000-0000-0000000000c1')::int, 12, 'seeding again does not duplicate');
select ok((select relrowsecurity from pg_class where oid = 'public.categories'::regclass), 'RLS enabled');
select set_config('test.b_ids', (select string_agg(id::text, ',') from public.categories
  where user_id = '00000000-0000-0000-0000-0000000000c2'), true);

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000c1","role":"authenticated"}';
select is((select count(*) from public.categories)::int, 12, 'A sees only own categories');
select is_empty($$ update public.categories set name = 'x'
  where user_id = '00000000-0000-0000-0000-0000000000c2' returning 1 $$, 'A cannot rename B categories');
select lives_ok($$ insert into public.categories (id, name, sort_order)
  values ('00000000-0000-0000-0000-00000000c1c1', 'Pets', 12) $$, 'A creates a category');
select is((select user_id from public.categories where id = '00000000-0000-0000-0000-00000000c1c1'),
  '00000000-0000-0000-0000-0000000000c1'::uuid, 'user_id defaults to the signed-in user');
select throws_ok($$ insert into public.categories (name, sort_order) values ('mercado', 13) $$,
  '23505', null, 'active names are unique, ignoring case');
select lives_ok($$ update public.categories set archived_at = now() where name = 'Pets' $$, 'A archives');
select lives_ok($$ insert into public.categories (name, sort_order) values ('Pets', 13) $$,
  'an archived name can be reused');
select throws_ok($$ insert into public.categories (name, sort_order) values ('   ', 14) $$,
  '23514', null, 'blank name is rejected');
select throws_ok(format($$ insert into public.categories (name, sort_order) values (%L, 14) $$,
  repeat('x', 41)), '23514', null, 'name over 40 chars is rejected');
select throws_ok($$ update public.categories set user_id = '00000000-0000-0000-0000-0000000000c2' $$,
  '42501', null, 'A cannot change user_id');
select throws_ok($$ delete from public.categories $$, '42501', null, 'categories are archived, not deleted');

select public.reorder_categories(array(
  select id from public.categories where name in ('Contas', 'Assinaturas') order by name desc
) || string_to_array(current_setting('test.b_ids'), ',')::uuid[]);
select is((select array_agg(name order by sort_order) from public.categories where name in ('Contas','Assinaturas')),
  array['Contas','Assinaturas'], 'reorder_categories sets the new order');

reset role;
select is((select array_agg(sort_order order by sort_order) from public.categories
  where user_id = '00000000-0000-0000-0000-0000000000c2'),
  array[1,2,3,4,5,6,7,8,9,10,11,12], 'B order is untouched');
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000c1","role":"authenticated"}';
select lives_ok(format($$ select public.reorder_categories(array[%L]::uuid[]) $$,
  (select id from public.categories limit 1)), 'reorder works with one id');

reset role;
set local role anonymous;
select throws_ok('select * from public.categories', '42501', null, 'anon has no access');

select * from finish();
rollback;
