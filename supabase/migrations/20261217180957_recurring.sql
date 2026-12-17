-- Gastos fixos e receitas recorrentes (seções 7.3, 8 e 9 da especificação).
-- O valor de cada mês vem do ajuste "só este mês" ou, sem ele, da versão mais recente que já vale.
-- Versões e ajustes só mudam pelas funções abaixo, que conferem o dono por auth.uid().

create table public.recurring_items (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  kind text not null check (kind in ('expense', 'income')),
  schedule text not null check (schedule in ('open_ended', 'fixed_term', 'installment')),
  name text not null check (char_length(btrim(name)) between 1 and 60),
  category_id uuid,
  due_day smallint check (due_day between 1 and 31),
  start_month date not null check (extract(day from start_month) = 1),
  end_month date check (extract(day from end_month) = 1 and end_month >= start_month),
  installments_total smallint check (installments_total between 2 and 120),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id),
  -- "no action" (e não restrict): a exclusão da conta apaga tudo na mesma cascata.
  foreign key (category_id, user_id) references public.categories (id, user_id),
  -- Fim menor que o calculado = quitado antecipadamente.
  check (schedule <> 'installment' or (kind = 'expense' and installments_total is not null
    and end_month is not null
    and end_month <= (start_month + make_interval(months => installments_total - 1))::date)),
  check ((schedule = 'installment') = (installments_total is not null)),
  check ((kind = 'expense') = (category_id is not null)),
  check (schedule <> 'fixed_term' or end_month is not null)
);

create table public.recurring_amounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid(),
  item_id uuid not null,
  effective_month date not null check (extract(day from effective_month) = 1),
  amount_cents bigint not null check (amount_cents between 1 and 1000000000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (item_id, user_id) references public.recurring_items (id, user_id) on delete cascade,
  unique (item_id, effective_month)
);

create table public.recurring_overrides (
  user_id uuid not null default auth.uid(),
  item_id uuid not null,
  month date not null check (extract(day from month) = 1),
  amount_cents bigint not null check (amount_cents between 0 and 1000000000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (item_id, month),
  foreign key (item_id, user_id) references public.recurring_items (id, user_id) on delete cascade
);

create table public.recurring_payments (
  user_id uuid not null default auth.uid(),
  item_id uuid not null,
  month date not null check (extract(day from month) = 1),
  paid_on date not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (item_id, month),
  foreign key (item_id, user_id) references public.recurring_items (id, user_id) on delete cascade
);

create index recurring_items_user_idx on public.recurring_items (user_id, start_month);
create index recurring_amounts_user_idx on public.recurring_amounts (user_id, item_id, effective_month);
create index recurring_overrides_user_idx on public.recurring_overrides (user_id, item_id, month);
create index recurring_payments_user_idx on public.recurring_payments (user_id, item_id, month);

create trigger recurring_items_set_updated_at before update on public.recurring_items
  for each row execute function public.set_updated_at();
create trigger recurring_amounts_set_updated_at before update on public.recurring_amounts
  for each row execute function public.set_updated_at();
create trigger recurring_overrides_set_updated_at before update on public.recurring_overrides
  for each row execute function public.set_updated_at();
create trigger recurring_payments_set_updated_at before update on public.recurring_payments
  for each row execute function public.set_updated_at();

alter table public.recurring_items enable row level security;
alter table public.recurring_amounts enable row level security;
alter table public.recurring_overrides enable row level security;
alter table public.recurring_payments enable row level security;

create policy own_rows on public.recurring_items for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy own_rows on public.recurring_amounts for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy own_rows on public.recurring_overrides for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy own_rows on public.recurring_payments for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

revoke all on public.recurring_items, public.recurring_amounts, public.recurring_overrides,
  public.recurring_payments from anon, authenticated;
grant select, delete on public.recurring_items to authenticated;
grant update (name, category_id, due_day) on public.recurring_items to authenticated;
grant select on public.recurring_amounts, public.recurring_overrides to authenticated;
grant select, delete on public.recurring_payments to authenticated;

-- Valor planejado do mês: ajuste do mês, senão a versão mais recente com início até o mês.
-- Nulo quando o item não vale no mês.
create or replace function public.recurring_month_amount(p_item uuid, p_month date)
returns bigint
language sql
stable
security invoker
set search_path = ''
as $$
  select case when exists (
      select 1 from public.recurring_items i
      where i.id = p_item and p_month >= i.start_month and (i.end_month is null or p_month <= i.end_month)
    ) then coalesce(
      (select o.amount_cents from public.recurring_overrides o where o.item_id = p_item and o.month = p_month),
      (select a.amount_cents from public.recurring_amounts a
        where a.item_id = p_item and a.effective_month <= p_month
        order by a.effective_month desc limit 1)
    )
  end
$$;

-- Cria o item e a primeira versão de valor. O id vem do front: repetir o mesmo id não faz nada.
create or replace function public.create_recurring_item(
  p_id uuid,
  p_kind text,
  p_schedule text,
  p_name text,
  p_start_month date,
  p_amount_cents bigint,
  p_category_id uuid default null,
  p_due_day smallint default null,
  p_end_month date default null,
  p_installments_total smallint default null
)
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

  insert into public.recurring_items
    (id, user_id, kind, schedule, name, category_id, due_day, start_month, end_month, installments_total)
  values (
    p_id, v_user, p_kind, p_schedule, btrim(p_name), p_category_id, p_due_day, p_start_month,
    case when p_schedule = 'installment' and p_installments_total is not null
      then (p_start_month + make_interval(months => p_installments_total - 1))::date
      else p_end_month end,
    p_installments_total
  )
  on conflict (id) do nothing;

  if not found then
    return;
  end if;

  insert into public.recurring_amounts (user_id, item_id, effective_month, amount_cents)
  values (v_user, p_id, p_start_month, p_amount_cents);
end;
$$;

-- "Só este mês" (ajuste, aceita 0) ou "daqui pra frente" (nova versão que vale até a próxima mudança).
create or replace function public.set_recurring_amount(p_item uuid, p_month date, p_amount_cents bigint, p_scope text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_item public.recurring_items;
begin
  if p_scope not in ('this_month', 'from_now') then
    raise exception 'invalid scope: %', p_scope using errcode = '22023';
  end if;

  select * into v_item from public.recurring_items
  where id = p_item and user_id = auth.uid()
  for update;
  if not found then
    raise exception 'item not found' using errcode = 'P0002';
  end if;

  if p_month < v_item.start_month or (v_item.end_month is not null and p_month > v_item.end_month) then
    raise exception 'month outside the item period' using errcode = '22023';
  end if;

  if p_scope = 'this_month' then
    insert into public.recurring_overrides (user_id, item_id, month, amount_cents)
    values (v_item.user_id, p_item, p_month, p_amount_cents)
    on conflict (item_id, month) do update set amount_cents = excluded.amount_cents;
    return;
  end if;

  if v_item.schedule = 'installment' then
    raise exception 'installments have a single amount' using errcode = '22023';
  end if;

  insert into public.recurring_amounts (user_id, item_id, effective_month, amount_cents)
  values (v_item.user_id, p_item, p_month, p_amount_cents)
  on conflict (item_id, effective_month) do update set amount_cents = excluded.amount_cents;
  -- "Daqui pra frente" vale para todos os meses seguintes: versões posteriores saem.
  delete from public.recurring_amounts where item_id = p_item and effective_month > p_month;
  delete from public.recurring_overrides where item_id = p_item and month = p_month;
end;
$$;

-- Encerrar: o último mês que conta. Os meses anteriores ficam como estão.
create or replace function public.end_recurring_item(p_item uuid, p_last_month date)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_item public.recurring_items;
begin
  select * into v_item from public.recurring_items
  where id = p_item and user_id = auth.uid()
  for update;
  if not found then
    raise exception 'item not found' using errcode = 'P0002';
  end if;

  if p_last_month < v_item.start_month then
    raise exception 'end before the start' using errcode = '22023';
  end if;
  if v_item.schedule = 'installment'
    and p_last_month > (v_item.start_month + make_interval(months => v_item.installments_total - 1))::date then
    raise exception 'end after the last installment' using errcode = '22023';
  end if;

  update public.recurring_items set end_month = p_last_month where id = p_item;
end;
$$;

revoke all on function public.recurring_month_amount(uuid, date) from public, anon;
revoke all on function public.create_recurring_item(uuid, text, text, text, date, bigint, uuid, smallint, date, smallint)
  from public, anon;
revoke all on function public.set_recurring_amount(uuid, date, bigint, text) from public, anon;
revoke all on function public.end_recurring_item(uuid, date) from public, anon;
grant execute on function public.recurring_month_amount(uuid, date) to authenticated;
grant execute on function public.create_recurring_item(uuid, text, text, text, date, bigint, uuid, smallint, date, smallint)
  to authenticated;
grant execute on function public.set_recurring_amount(uuid, date, bigint, text) to authenticated;
grant execute on function public.end_recurring_item(uuid, date) to authenticated;
