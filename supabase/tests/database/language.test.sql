begin;
select plan(19);

insert into auth.users (id, email, is_anonymous, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000000f1', 'f1@test.local', false, '{"lang":"en","display_name":"Ana"}'),
  ('00000000-0000-0000-0000-0000000000f2', 'f2@test.local', false, '{"lang":"xx"}'),
  ('00000000-0000-0000-0000-0000000000f3', null, true, '{"lang":"en"}');

create function pg_temp.claims(p_user text, p_anon boolean) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated',
    'is_anonymous', p_anon)::text, true)
$$;

select ok(not has_function_privilege('anon', 'public.set_language(text)', 'execute'), 'anon cannot set a language');
select ok(not has_function_privilege('authenticated', 'public.seed_default_categories(uuid, text)', 'execute'),
  'authenticated cannot seed categories');
select ok(not has_column_privilege('authenticated', 'public.profiles', 'language', 'update'),
  'the language only changes through set_language');

set local role authenticated;

-- Cadastro em inglês.
select pg_temp.claims('00000000-0000-0000-0000-0000000000f1', false);
select is((select language from public.profiles), 'en', 'sign up language is saved');
select is((select count(*) from public.categories where name in ('Groceries', 'Bills', 'Other'))::int, 3,
  'default categories in English');

-- Idioma desconhecido: fica vazio e as categorias em português.
select pg_temp.claims('00000000-0000-0000-0000-0000000000f2', false);
select is((select language from public.profiles), null, 'unknown language is ignored');
select is((select array_agg(name order by sort_order) from public.categories), array['Assinaturas', 'Contas',
  'Impostos', 'Educação', 'Lazer', 'Moradia', 'Mercado', 'Alimentação', 'Saúde', 'Transporte', 'Outros'],
  'defaults stay in Portuguese, in the same order');
select throws_ok($$ select public.set_language('fr') $$, '22023', 'invalid_language', 'only pt and en');

-- Troca: só os nomes padrão mudam, sem bater em nome que já existe.
update public.categories set name = 'Feira' where name = 'Mercado';
update public.categories set name = 'Leisure' where name = 'Moradia';
select lives_ok($$ select public.set_language('en') $$, 'switch to English');
select is((select language from public.profiles), 'en', 'language saved');
select ok(exists (select 1 from public.categories where name = 'Feira'), 'a renamed category is kept');
select ok(exists (select 1 from public.categories where name = 'Lazer'), 'no duplicated name');
select ok(exists (select 1 from public.categories where name = 'Health'), 'default names are translated');
select lives_ok($$ select public.set_language('pt') $$, 'back to Portuguese');
select ok(exists (select 1 from public.categories where name = 'Saúde'), 'and the names come back');

-- Demonstração em inglês.
select pg_temp.claims('00000000-0000-0000-0000-0000000000f3', true);
select public.seed_demo_data();
select is((select count(*) from public.transactions
  where description in ('Supermercado', 'Feira', 'Almoço', 'Cinema', 'Combustível', 'Farmácia', 'Show', 'Freela'))::int, 0,
  'demo transactions in English');
select ok(exists (select 1 from public.recurring_items where name = 'Rent')
  and exists (select 1 from public.savings_goals where name = 'Emergency fund'), 'demo items and goals in English');
select is((select count(*) from public.budget_status(date_trunc('month', public.today_sp())::date)
  where name = 'Groceries' and budget_cents = 90000)::int, 1, 'demo budget on the translated category');

reset role;
select is((select raw_user_meta_data ->> 'lang' from auth.users where id = '00000000-0000-0000-0000-0000000000f2'), 'pt',
  'the e-mail templates read the language from the metadata');

select * from finish();
rollback;
