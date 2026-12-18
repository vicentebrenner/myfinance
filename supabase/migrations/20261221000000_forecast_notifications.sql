-- Previsão dos próximos meses e notificações calculadas (spec 7.8 e 7.9).

-- Próximos meses: o mesmo month_summary, aplicado a cada mês depois do atual.
create or replace function public.forecast(p_months int default 6, p_today date default null)
returns table (
  month date,
  income_cents bigint,
  fixed_cents bigint,
  budget_cents bigint,
  variable_cents bigint,
  saved_cents bigint,
  withdrawn_cents bigint,
  forecast_cents bigint
)
language sql
stable
security invoker
set search_path = ''
as $$
  select m.month, s.income_cents, s.fixed_cents,
    coalesce((select sum(b.amount_cents) from public.budgets b where b.month = m.month), 0)::bigint,
    s.variable_cents, s.saved_cents, s.withdrawn_cents, s.forecast_cents
  from generate_series(1, least(greatest(p_months, 1), 12)) n
  cross join lateral (
    select (date_trunc('month', coalesce(p_today, public.today_sp())) + make_interval(months => n))::date as month
  ) m
  cross join lateral public.month_summary(m.month) s
  order by m.month
$$;

create table public.notification_reads (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  key text not null check (char_length(key) between 1 and 120),
  read_at timestamptz not null default now(),
  primary key (user_id, key)
);

alter table public.notification_reads enable row level security;
revoke all on public.notification_reads from anon, authenticated;
grant select on public.notification_reads to authenticated;
grant insert (key) on public.notification_reads to authenticated;
create policy own_rows on public.notification_reads for select to authenticated
  using (user_id = (select auth.uid()));

-- Alertas de agora, já sem os lidos. A chave é estável: lida uma vez, não volta.
create or replace function public.notifications(p_today date default null)
returns table (
  key text,
  kind text,
  ref_id uuid,
  month date,
  name text,
  amount_cents bigint,
  due_on date
)
language sql
stable
security invoker
set search_path = ''
as $$
  with params as (
    select coalesce(p_today, public.today_sp()) as today,
      date_trunc('month', coalesce(p_today, public.today_sp()))::date as cur
  ),
  fixed as (
    select r.*, mo.month
    from params p
    cross join lateral (values ((p.cur - interval '1 month')::date), (p.cur), ((p.cur + interval '1 month')::date)) mo(month)
    cross join lateral public.recurring_status(mo.month, p.today) r
    where r.kind = 'expense'
  ),
  alerts as (
    select 'late:' || f.id || ':' || to_char(f.month, 'YYYY-MM'), 'late', f.id, f.month, f.name, f.amount_cents, f.due_on
    from fixed f where f.status = 'late' and f.amount_cents > 0
    union all
    select 'due:' || f.id || ':' || to_char(f.month, 'YYYY-MM'), 'due', f.id, f.month, f.name, f.amount_cents, f.due_on
    from fixed f, params p
    where f.status = 'pending' and f.amount_cents > 0 and f.due_on <= p.today + 3
    union all
    select
      case when b.spent_cents > b.budget_cents then 'budget_over:' else 'budget_80:' end
        || b.category_id || ':' || to_char(p.cur, 'YYYY-MM'),
      case when b.spent_cents > b.budget_cents then 'budget_over' else 'budget_80' end,
      b.category_id, p.cur, b.name, b.spent_cents, null::date
    from params p
    cross join lateral public.budget_status(p.cur) b
    where b.budget_cents > 0 and b.spent_cents * 10 >= b.budget_cents * 8
    union all
    select 'goal_reached:' || g.id, 'goal_reached', g.id, null::date, g.name, g.target_cents, null::date
    from public.goal_balances g
    where g.archived_at is null and g.balance_cents >= g.target_cents
    union all
    -- Atrás do ritmo: saldo abaixo do que uma divisão igual por mês, da criação até o prazo, já teria guardado.
    select 'goal_behind:' || g.id || ':' || to_char(p.cur, 'YYYY-MM'), 'goal_behind', g.id, p.cur, g.name,
      g.target_cents - g.balance_cents, null::date
    from public.goal_balances g, params p
    cross join lateral (
      select date_trunc('month', g.created_at at time zone 'America/Sao_Paulo')::date as start
    ) c
    cross join lateral (
      select (extract(year from age(p.cur, c.start)) * 12 + extract(month from age(p.cur, c.start)))::int as elapsed,
        (extract(year from age(g.deadline_month, c.start)) * 12 + extract(month from age(g.deadline_month, c.start)))::int + 1 as total
    ) t
    where g.archived_at is null and g.deadline_month is not null and g.balance_cents < g.target_cents
      and t.elapsed >= 1 and t.total >= 1
      and g.balance_cents * t.total < g.target_cents * least(t.elapsed, t.total)
    union all
    select 'closing:' || to_char(prev.month, 'YYYY-MM'), 'closing', null::uuid, prev.month, null::text, null::bigint, null::date
    from params p
    cross join lateral (select (p.cur - interval '1 month')::date as month) prev
    where not exists (select 1 from public.month_closings c where c.month = prev.month and c.status = 'closed')
      and exists (
        select 1 from public.month_summary(prev.month) s
        where s.income_cents <> 0 or s.fixed_cents <> 0 or s.variable_cents <> 0 or s.saved_cents <> 0
      )
  )
  select a.* from alerts a (key, kind, ref_id, month, name, amount_cents, due_on)
  where not exists (select 1 from public.notification_reads r where r.key = a.key)
  order by case a.kind when 'late' then 0 when 'due' then 1 when 'budget_over' then 2
    when 'closing' then 3 when 'budget_80' then 4 when 'goal_behind' then 5 else 6 end,
    a.due_on nulls last, a.name nulls first
$$;

-- Só aceita chave de alerta que existe agora; assim a tabela não cresce com lixo.
create policy insert_current on public.notification_reads for insert to authenticated
  with check (user_id = (select auth.uid())
    and key in (select n.key from public.notifications() n));

create or replace function public.mark_notifications_read(p_keys text[])
returns void
language sql
security invoker
set search_path = ''
as $$
  insert into public.notification_reads (key)
  select n.key from public.notifications() n where n.key = any(p_keys)
  on conflict do nothing
$$;

revoke all on function public.forecast(int, date) from public, anon;
revoke all on function public.notifications(date) from public, anon;
revoke all on function public.mark_notifications_read(text[]) from public, anon;
grant execute on function public.forecast(int, date) to authenticated;
grant execute on function public.notifications(date) to authenticated;
grant execute on function public.mark_notifications_read(text[]) to authenticated;
