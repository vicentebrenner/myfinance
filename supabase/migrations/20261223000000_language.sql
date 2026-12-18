-- Idioma da conta (pt ou en). Vazio: a pessoa entrou com o Google e o app ainda não informou.
alter table public.profiles add column language text check (language in ('pt', 'en'));
update public.profiles set language = 'pt';

-- Os nomes que o próprio app cria. `demo`: só existem na demonstração.
create or replace function private.default_names()
returns table (pt text, en text, demo boolean)
language sql
immutable
set search_path = ''
as $$
  values
    ('Assinaturas', 'Subscriptions', false),
    ('Contas', 'Bills', false),
    ('Impostos', 'Taxes', false),
    ('Educação', 'Education', false),
    ('Lazer', 'Leisure', false),
    ('Moradia', 'Housing', false),
    ('Mercado', 'Groceries', false),
    ('Alimentação', 'Dining', false),
    ('Saúde', 'Health', false),
    ('Transporte', 'Transport', false),
    ('Outros', 'Other', false),
    ('Visitante', 'Guest', true),
    ('Salário', 'Salary', true),
    ('Aluguel', 'Rent', true),
    ('Celular', 'Cell phone', true),
    ('Notebook', 'Laptop', true),
    ('Supermercado', 'Supermarket', true),
    ('Feira', 'Farmers market', true),
    ('Almoço', 'Lunch', true),
    ('Cinema', 'Movies', true),
    ('Combustível', 'Fuel', true),
    ('Farmácia', 'Pharmacy', true),
    ('Show', 'Concert', true),
    ('Freela', 'Freelance work', true),
    ('Reserva de emergência', 'Emergency fund', true),
    ('Viagem', 'Trip', true);
$$;

revoke execute on function private.default_names() from public;

-- Traduz as categorias padrão que a pessoa não renomeou; na demonstração, também os dados fictícios.
create or replace function private.translate_defaults(p_language text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
begin
  update public.categories c set name = n.new_name
  from (
    select case p_language when 'en' then pt else en end as old_name,
      case p_language when 'en' then en else pt end as new_name
    from private.default_names() where not demo
  ) n
  where c.user_id = v_user and c.name = n.old_name
    and not exists (
      select 1 from public.categories o where o.user_id = v_user and lower(o.name) = lower(n.new_name)
    );

  if not coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) then
    return;
  end if;

  update public.profiles t set display_name = case p_language when 'en' then n.en else n.pt end
  from private.default_names() n
  where n.demo and t.user_id = v_user
    and t.display_name = case p_language when 'en' then n.pt else n.en end;
  update public.recurring_items t set name = case p_language when 'en' then n.en else n.pt end
  from private.default_names() n
  where n.demo and t.user_id = v_user and t.name = case p_language when 'en' then n.pt else n.en end;
  update public.transactions t set description = case p_language when 'en' then n.en else n.pt end
  from private.default_names() n
  where n.demo and t.user_id = v_user
    and t.description = case p_language when 'en' then n.pt else n.en end;
  update public.savings_goals t set name = case p_language when 'en' then n.en else n.pt end
  from private.default_names() n
  where n.demo and t.user_id = v_user and t.name = case p_language when 'en' then n.pt else n.en end;
end;
$$;

revoke execute on function private.translate_defaults(text) from public, anon;
grant execute on function private.translate_defaults(text) to authenticated;

-- Guarda o idioma na conta. O metadado `lang` é o que os modelos de e-mail do Auth leem.
create or replace function public.set_language(p_language text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
begin
  if v_user is null then
    raise exception 'not signed in';
  end if;
  if p_language is null or p_language not in ('pt', 'en') then
    raise exception 'invalid_language' using errcode = '22023';
  end if;
  update public.profiles set language = p_language where user_id = v_user;
  update auth.users
  set raw_user_meta_data = coalesce(raw_user_meta_data, '{}'::jsonb) || jsonb_build_object('lang', p_language)
  where id = v_user;
  perform private.translate_defaults(p_language);
end;
$$;

revoke execute on function public.set_language(text) from public, anon;
grant execute on function public.set_language(text) to authenticated;

-- As 11 padrão no idioma da conta; não faz nada se a pessoa já tem alguma categoria.
drop function public.seed_default_categories(uuid);
create function public.seed_default_categories(p_user uuid, p_language text default 'pt')
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (select 1 from public.categories where user_id = p_user) then
    return;
  end if;
  insert into public.categories (user_id, name, sort_order)
  select p_user, case p_language when 'en' then t.en else t.pt end, t.ord::int
  from private.default_names() with ordinality as t(pt, en, demo, ord)
  where not t.demo;
end;
$$;

revoke execute on function public.seed_default_categories(uuid, text) from public, anon, authenticated;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_language text := new.raw_user_meta_data ->> 'lang';
begin
  if v_language not in ('pt', 'en') then
    v_language := null;
  end if;
  insert into public.profiles (user_id, display_name, language)
  values (
    new.id,
    left(coalesce(
      nullif(btrim(new.raw_user_meta_data ->> 'display_name'), ''),
      nullif(btrim(new.raw_user_meta_data ->> 'full_name'), ''),
      nullif(btrim(new.raw_user_meta_data ->> 'name'), '')
    ), 60),
    v_language
  );
  perform public.seed_default_categories(new.id, coalesce(v_language, 'pt'));
  return new;
end;
$$;

-- O seed procura as categorias pelo nome em português: traduz na ida e volta ao idioma da conta no fim.
create or replace function public.seed_demo_data()
returns void
language sql
security invoker
set search_path = ''
as $$
  select private.translate_defaults('pt');
  select private.seed_demo_data_at(public.today_sp());
  select private.seed_demo_goals_at(public.today_sp());
  select private.translate_defaults(
    coalesce((select language from public.profiles where user_id = (select auth.uid())), 'pt'));
$$;
