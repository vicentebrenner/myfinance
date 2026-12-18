-- Fechamento do mês e histórico (seções 7.6 e 7.1 da especificação).
-- O ajuste é um total fixo: com o mês fechado, lançamentos novos da categoria ajustada não mudam o considerado.

create table public.month_closings (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  month date not null check (extract(day from month) = 1),
  status text not null check (status in ('closed', 'reopened')),
  closed_at timestamptz not null default now(),
  primary key (user_id, month)
);

create table public.closing_adjustments (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  month date not null,
  category_id uuid not null,
  informed_total_cents bigint not null check (informed_total_cents between 0 and 1000000000),
  launched_at_closing_cents bigint not null,
  primary key (user_id, month, category_id),
  foreign key (user_id, month) references public.month_closings (user_id, month) on delete cascade,
  foreign key (category_id, user_id) references public.categories (id, user_id)
);

create index closing_adjustments_category_idx on public.closing_adjustments (category_id);

alter table public.month_closings enable row level security;
alter table public.closing_adjustments enable row level security;

create policy own_rows on public.month_closings for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy own_rows on public.closing_adjustments for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Escrita só pelas funções de fechamento.
revoke all on public.month_closings, public.closing_adjustments from anon, authenticated;
grant select on public.month_closings, public.closing_adjustments to authenticated;

-- Gasto variável por categoria no mês: lançado (ao vivo), informado no fechamento e considerado.
-- Um mês reaberto guarda o informado só para preencher o próximo fechamento.
create or replace function public.month_spending(p_month date)
returns table (
  category_id uuid,
  launched_cents bigint,
  informed_cents bigint,
  considered_cents bigint,
  adjusted boolean
)
language sql
stable
security invoker
set search_path = ''
as $$
  with launched as (
    select t.category_id, sum(t.amount_cents)::bigint as total
    from public.transactions t
    where t.kind = 'expense'
      and t.occurred_on between p_month and (p_month + interval '1 month - 1 day')::date
    group by t.category_id
  ),
  adj as (
    select a.category_id, a.informed_total_cents, c.status = 'closed' as active
    from public.closing_adjustments a
    join public.month_closings c on c.user_id = a.user_id and c.month = a.month
    where a.month = p_month
  )
  select
    coalesce(l.category_id, a.category_id),
    coalesce(l.total, 0),
    a.informed_total_cents,
    case when a.active then a.informed_total_cents else coalesce(l.total, 0) end,
    coalesce(a.active, false)
  from launched l
  full join adj a on a.category_id = l.category_id
$$;

-- Mesma assinatura: V passa a ser o considerado.
create or replace function public.month_summary(p_month date)
returns table (
  income_cents bigint,
  fixed_cents bigint,
  variable_cents bigint,
  saved_cents bigint,
  withdrawn_cents bigint,
  realized_cents bigint,
  forecast_cents bigint
)
language sql
stable
security invoker
set search_path = ''
as $$
  with recurring as (
    select
      coalesce(sum(public.recurring_month_amount(i.id, p_month)) filter (where i.kind = 'income'), 0) as income,
      coalesce(sum(public.recurring_month_amount(i.id, p_month)) filter (where i.kind = 'expense'), 0) as fixed
    from public.recurring_items i
    where i.start_month <= p_month and (i.end_month is null or i.end_month >= p_month)
  ),
  spent as (
    select m.category_id, m.considered_cents as spent from public.month_spending(p_month) m
  ),
  budget as (
    select b.category_id, b.amount_cents from public.budgets b where b.month = p_month
  ),
  planned as (
    select coalesce(sum(greatest(coalesce(b.amount_cents, 0), coalesce(s.spent, 0))), 0) as planned
    from budget b full join spent s on s.category_id = b.category_id
  ),
  goals as (
    select
      coalesce(sum(m.amount_cents) filter (where m.kind = 'deposit'), 0)::bigint as saved,
      coalesce(sum(m.amount_cents) filter (where m.kind = 'withdrawal'), 0)::bigint as withdrawn
    from public.savings_movements m
    where m.occurred_on between p_month and (p_month + interval '1 month - 1 day')::date
  ),
  totals as (
    select
      (r.income + coalesce((
        select sum(t.amount_cents) from public.transactions t
        where t.kind = 'income'
          and t.occurred_on between p_month and (p_month + interval '1 month - 1 day')::date
      ), 0))::bigint as income,
      r.fixed::bigint as fixed,
      coalesce((select sum(spent) from spent), 0)::bigint as variable,
      p.planned::bigint as planned,
      g.saved, g.withdrawn
    from recurring r, planned p, goals g
  )
  select income, fixed, variable, saved, withdrawn,
    income - fixed - variable - saved + withdrawn,
    income - fixed - planned - saved + withdrawn
  from totals
$$;

-- Mesma assinatura: o gasto da categoria passa a ser o considerado.
create or replace function public.budget_status(p_month date)
returns table (
  category_id uuid,
  name text,
  sort_order int,
  budget_cents bigint,
  spent_cents bigint,
  status text
)
language sql
stable
security invoker
set search_path = ''
as $$
  with spent as (
    select m.category_id, m.considered_cents as spent from public.month_spending(p_month) m
  )
  select
    c.id, c.name, c.sort_order, b.amount_cents, coalesce(s.spent, 0),
    case
      when b.amount_cents is null then 'none'
      when coalesce(s.spent, 0) > b.amount_cents then 'over'
      when coalesce(s.spent, 0) > 0 and coalesce(s.spent, 0) * 5 >= b.amount_cents * 4 then 'warning'
      else 'ok'
    end
  from public.categories c
  left join public.budgets b on b.category_id = c.id and b.month = p_month
  left join spent s on s.category_id = c.id
  where c.archived_at is null or b.category_id is not null or s.category_id is not null
  order by c.sort_order, c.name
$$;

-- Fecha o mês (só depois que ele acabou). p_adjustments: [{"category_id": ..., "informed_total_cents": ...}].
-- Categorias fora da lista ficam confirmadas e seguem os lançamentos ao vivo.
create or replace function public.close_month(p_month date, p_adjustments jsonb default '[]'::jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
begin
  if v_user is null then
    raise exception 'not authenticated' using errcode = '42501';
  end if;
  if extract(day from p_month) <> 1 or p_month < date '2000-01-01'
     or p_month >= date_trunc('month', public.today_sp())::date then
    raise exception 'closing_not_available';
  end if;

  insert into public.month_closings (user_id, month, status, closed_at)
  values (v_user, p_month, 'closed', now())
  on conflict (user_id, month) do update set status = 'closed', closed_at = now();

  delete from public.closing_adjustments where user_id = v_user and month = p_month;
  insert into public.closing_adjustments (user_id, month, category_id, informed_total_cents, launched_at_closing_cents)
  select v_user, p_month, a.category_id, a.informed_total_cents,
    coalesce((
      select sum(t.amount_cents) from public.transactions t
      where t.user_id = v_user and t.kind = 'expense' and t.category_id = a.category_id
        and t.occurred_on between p_month and (p_month + interval '1 month - 1 day')::date
    ), 0)
  from jsonb_to_recordset(p_adjustments) as a (category_id uuid, informed_total_cents bigint);
end;
$$;

-- Reabrir desliga os ajustes; os valores informados ficam para o próximo fechamento.
create or replace function public.reopen_month(p_month date)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.month_closings set status = 'reopened'
  where user_id = auth.uid() and month = p_month and status = 'closed';
  if not found then
    raise exception 'closing not found' using errcode = 'P0002';
  end if;
end;
$$;

-- Um mês por linha, do primeiro com dados até p_to, com o saldo acumulado da sobra realizada.
create or replace function public.month_history(p_to date)
returns table (
  month date,
  income_cents bigint,
  fixed_cents bigint,
  variable_cents bigint,
  saved_cents bigint,
  withdrawn_cents bigint,
  realized_cents bigint,
  accumulated_cents bigint,
  budget_count int,
  over_count int,
  closing_status text
)
language sql
stable
security invoker
set search_path = ''
as $$
  with first_month as (
    select greatest(least(
      (select date_trunc('month', min(t.occurred_on))::date from public.transactions t),
      (select min(i.start_month) from public.recurring_items i),
      (select date_trunc('month', min(m.occurred_on))::date from public.savings_movements m)
    ), (p_to - interval '20 years')::date) as m
  ),
  months as (
    select g::date as month
    from first_month f, generate_series(f.m, p_to, interval '1 month') g
  )
  select
    m.month, s.income_cents, s.fixed_cents, s.variable_cents, s.saved_cents, s.withdrawn_cents,
    s.realized_cents,
    (sum(s.realized_cents) over (order by m.month))::bigint,
    b.budget_count, b.over_count, c.status
  from months m
  cross join lateral public.month_summary(m.month) s
  cross join lateral (
    select
      (count(*) filter (where bs.budget_cents is not null))::int as budget_count,
      (count(*) filter (where bs.status = 'over'))::int as over_count
    from public.budget_status(m.month) bs
  ) b
  left join public.month_closings c on c.month = m.month
  order by m.month
$$;

revoke all on function public.month_spending(date) from public, anon;
revoke all on function public.close_month(date, jsonb) from public, anon;
revoke all on function public.reopen_month(date) from public, anon;
revoke all on function public.month_history(date) from public, anon;
grant execute on function public.month_spending(date) to authenticated;
grant execute on function public.close_month(date, jsonb) to authenticated;
grant execute on function public.reopen_month(date) to authenticated;
grant execute on function public.month_history(date) to authenticated;
