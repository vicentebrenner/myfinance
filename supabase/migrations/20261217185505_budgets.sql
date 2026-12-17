-- Orçamento: teto de gasto variável por categoria e mês (seções 7.5 e 9 da especificação).
-- Escrita só pelas funções; o front lê e apaga direto.

create table public.budgets (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  category_id uuid not null,
  month date not null check (extract(day from month) = 1),
  amount_cents bigint not null check (amount_cents between 0 and 1000000000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, category_id, month),
  -- "no action" (e não restrict): a exclusão da conta apaga tudo na mesma cascata.
  foreign key (category_id, user_id) references public.categories (id, user_id)
);

create index budgets_user_month_idx on public.budgets (user_id, month);

create trigger budgets_set_updated_at before update on public.budgets
  for each row execute function public.set_updated_at();

alter table public.budgets enable row level security;

create policy own_rows on public.budgets for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

revoke all on public.budgets from anon, authenticated;
grant select, delete on public.budgets to authenticated;

-- Define ou muda o teto. A chave composta recusa categoria de outro usuário.
create or replace function public.set_budget(p_category_id uuid, p_month date, p_amount_cents bigint)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
begin
  if v_user is null then
    raise exception 'not signed in' using errcode = 'P0001';
  end if;

  insert into public.budgets (user_id, category_id, month, amount_cents)
  values (v_user, p_category_id, p_month, p_amount_cents)
  on conflict (user_id, category_id, month) do update set amount_cents = excluded.amount_cents;
end;
$$;

-- "Copiar do mês anterior": só cria o que ainda não existe, e só para categorias ativas.
create or replace function public.copy_budget(p_from date, p_to date)
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count int;
begin
  insert into public.budgets (user_id, category_id, month, amount_cents)
  select b.user_id, b.category_id, p_to, b.amount_cents
  from public.budgets b
  join public.categories c on c.id = b.category_id and c.user_id = b.user_id
  where b.user_id = auth.uid() and b.month = p_from and c.archived_at is null
  on conflict (user_id, category_id, month) do nothing;

  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

revoke all on function public.set_budget(uuid, date, bigint) from public, anon;
revoke all on function public.copy_budget(date, date) from public, anon;
grant execute on function public.set_budget(uuid, date, bigint) to authenticated;
grant execute on function public.copy_budget(date, date) to authenticated;
