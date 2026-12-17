-- Categorias (seções 7.10 e 9 da especificação). Categoria com uso é arquivada, nunca apagada.

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 40),
  sort_order int not null,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id)
);

create unique index categories_active_name_key
  on public.categories (user_id, lower(name)) where archived_at is null;

create trigger categories_set_updated_at
  before update on public.categories
  for each row execute function public.set_updated_at();

alter table public.categories enable row level security;

create policy own_rows on public.categories for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

revoke all on public.categories from anon, authenticated;
grant select on public.categories to authenticated;
grant insert (id, name, sort_order) on public.categories to authenticated;
grant update (name, sort_order, archived_at) on public.categories to authenticated;

-- As 11 padrão; não faz nada se o usuário já tem alguma categoria.
create or replace function public.seed_default_categories(p_user uuid)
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
  select p_user, name, ord::int
  from unnest(array['Assinaturas', 'Contas', 'Impostos', 'Educação', 'Lazer', 'Moradia',
    'Mercado', 'Alimentação', 'Saúde', 'Transporte', 'Outros']) with ordinality as t(name, ord);
end;
$$;

revoke execute on function public.seed_default_categories(uuid) from public, anon, authenticated;

-- Cadastro: perfil (nome do cadastro ou do Google) e categorias padrão.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (user_id, display_name)
  values (
    new.id,
    left(coalesce(
      nullif(btrim(new.raw_user_meta_data ->> 'display_name'), ''),
      nullif(btrim(new.raw_user_meta_data ->> 'full_name'), ''),
      nullif(btrim(new.raw_user_meta_data ->> 'name'), '')
    ), 60)
  );
  perform public.seed_default_categories(new.id);
  return new;
end;
$$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;

-- Contas que já existiam ganham as padrão.
select public.seed_default_categories(id) from auth.users;

-- Nova ordem numa transação só: posição no array. A RLS ignora ids de outro usuário.
create or replace function public.reorder_categories(p_ids uuid[])
returns void
language sql
security invoker
set search_path = ''
as $$
  update public.categories
  set sort_order = array_position(p_ids, id)
  where id = any (p_ids);
$$;

revoke execute on function public.reorder_categories(uuid[]) from public, anon;
grant execute on function public.reorder_categories(uuid[]) to authenticated;
