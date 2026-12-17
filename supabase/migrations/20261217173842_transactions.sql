-- Lançamentos (seções 7.4, 8 e 9 da especificação). O id vem do front: reenvio do mesmo id é ignorado.

create table public.transactions (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  kind text not null check (kind in ('expense', 'income')),
  amount_cents bigint not null check (amount_cents between 1 and 1000000000),
  category_id uuid,
  occurred_on date not null,
  description text check (char_length(description) <= 140),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- "no action" (e não restrict): a exclusão da conta apaga categorias e lançamentos na mesma cascata.
  foreign key (category_id, user_id) references public.categories (id, user_id),
  check ((kind = 'expense') = (category_id is not null))
);

create index transactions_user_date_idx on public.transactions (user_id, occurred_on desc, id);
create index transactions_user_category_idx on public.transactions (user_id, category_id, occurred_on);

create trigger transactions_set_updated_at
  before update on public.transactions
  for each row execute function public.set_updated_at();

alter table public.transactions enable row level security;

create policy own_rows on public.transactions for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

revoke all on public.transactions from anon, authenticated;
grant select, delete on public.transactions to authenticated;
grant insert (id, kind, amount_cents, category_id, occurred_on, description)
  on public.transactions to authenticated;
grant update (kind, amount_cents, category_id, occurred_on, description)
  on public.transactions to authenticated;

-- Lista com filtros e paginação por cursor: a última linha da página anterior vai em p_after_*.
create or replace function public.list_transactions(
  p_from date,
  p_to date,
  p_kind text default null,
  p_category_id uuid default null,
  p_search text default null,
  p_sort text default 'date_desc',
  p_after_date date default null,
  p_after_amount bigint default null,
  p_after_id uuid default null,
  p_limit int default 50
)
returns setof public.transactions
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  pattern text := '%' || replace(replace(replace(coalesce(p_search, ''), '\', '\\'), '%', '\%'), '_', '\_') || '%';
begin
  if p_sort not in ('date_desc', 'date_asc', 'amount_desc', 'amount_asc') then
    raise exception 'invalid sort: %', p_sort using errcode = '22023';
  end if;

  return query
  select t.*
  from public.transactions t
  where t.occurred_on between p_from and p_to
    and (p_kind is null or t.kind = p_kind)
    and (p_category_id is null or t.category_id = p_category_id)
    and (coalesce(p_search, '') = '' or t.description ilike pattern)
    and (p_after_id is null or case p_sort
      when 'date_desc' then (t.occurred_on, t.id) < (p_after_date, p_after_id)
      when 'date_asc' then (t.occurred_on, t.id) > (p_after_date, p_after_id)
      when 'amount_desc' then (t.amount_cents, t.id) < (p_after_amount, p_after_id)
      else (t.amount_cents, t.id) > (p_after_amount, p_after_id)
    end)
  order by
    case when p_sort = 'date_desc' then t.occurred_on end desc,
    case when p_sort = 'date_asc' then t.occurred_on end,
    case when p_sort = 'amount_desc' then t.amount_cents end desc,
    case when p_sort = 'amount_asc' then t.amount_cents end,
    case when p_sort in ('date_desc', 'amount_desc') then t.id end desc,
    case when p_sort in ('date_asc', 'amount_asc') then t.id end
  limit least(greatest(coalesce(p_limit, 50), 1), 100);
end;
$$;

revoke execute on function public.list_transactions(date, date, text, uuid, text, text, date, bigint, uuid, int)
  from public, anon;
grant execute on function public.list_transactions(date, date, text, uuid, text, text, date, bigint, uuid, int)
  to authenticated;
