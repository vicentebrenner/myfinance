-- Próximos meses: mês sem nenhum orçamento usa o do último mês que tem, como estimativa.
drop function public.forecast(int, date);

create function public.forecast(p_months int default 6, p_today date default null)
returns table (
  month date,
  income_cents bigint,
  fixed_cents bigint,
  budget_cents bigint,
  variable_cents bigint,
  saved_cents bigint,
  withdrawn_cents bigint,
  forecast_cents bigint,
  budget_estimated boolean
)
language sql
stable
security invoker
set search_path = ''
as $$
  select m.month, s.income_cents, s.fixed_cents, plan.budget, s.variable_cents, s.saved_cents, s.withdrawn_cents,
    (s.income_cents - s.fixed_cents - plan.planned - s.saved_cents + s.withdrawn_cents)::bigint,
    coalesce(src.month < m.month, false) and plan.budget > 0
  from generate_series(1, least(greatest(p_months, 1), 12)) n
  cross join lateral (
    select (date_trunc('month', coalesce(p_today, public.today_sp())) + make_interval(months => n))::date as month
  ) m
  cross join lateral public.month_summary(m.month) s
  cross join lateral (select max(b.month) as month from public.budgets b where b.month <= m.month) src
  cross join lateral (
    select
      coalesce(sum(b.amount_cents), 0)::bigint as budget,
      coalesce(sum(greatest(coalesce(b.amount_cents, 0), coalesce(v.considered_cents, 0))), 0) as planned
    from (
      select b.category_id, b.amount_cents
      from public.budgets b
      join public.categories c on c.id = b.category_id
      -- Categoria arquivada só conta no mês em que o limite foi definido.
      where b.month = src.month and (src.month = m.month or c.archived_at is null)
    ) b
    full join public.month_spending(m.month) v on v.category_id = b.category_id
  ) plan
  order by m.month
$$;

revoke all on function public.forecast(int, date) from public, anon;
grant execute on function public.forecast(int, date) to authenticated;
