-- Números do mês (seção 7.1) e estado do orçamento por categoria (seção 7.5).
-- O front só mostra o que estas funções devolvem; nada de sobra é recalculado fora do banco.
-- Fase 1: sem caixinhas nem fechamento, então G = S = 0 e Vc é a soma dos lançamentos.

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
  entries as (
    select t.kind, t.category_id, t.amount_cents
    from public.transactions t
    where t.occurred_on between p_month and (p_month + interval '1 month - 1 day')::date
  ),
  spent as (
    select category_id, sum(amount_cents) as spent from entries where kind = 'expense' group by category_id
  ),
  budget as (
    select b.category_id, b.amount_cents from public.budgets b where b.month = p_month
  ),
  -- Sobra prevista: cada categoria conta pelo maior entre o teto e o gasto (o estouro entra na conta).
  planned as (
    select coalesce(sum(greatest(coalesce(b.amount_cents, 0), coalesce(s.spent, 0))), 0) as planned
    from budget b full join spent s on s.category_id = b.category_id
  ),
  totals as (
    select
      (r.income + coalesce((select sum(amount_cents) from entries where kind = 'income'), 0))::bigint as income,
      r.fixed::bigint as fixed,
      coalesce((select sum(amount_cents) from entries where kind = 'expense'), 0)::bigint as variable,
      p.planned::bigint as planned
    from recurring r, planned p
  )
  select income, fixed, variable, 0::bigint, 0::bigint,
    income - fixed - variable,
    income - fixed - planned
  from totals
$$;

-- Por categoria: teto (nulo se não tem), gasto variável do mês e estado.
-- Aparecem as ativas e as arquivadas que ainda têm teto ou gasto no mês.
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
    select t.category_id, sum(t.amount_cents)::bigint as spent
    from public.transactions t
    where t.kind = 'expense'
      and t.occurred_on between p_month and (p_month + interval '1 month - 1 day')::date
    group by t.category_id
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

revoke all on function public.month_summary(date) from public, anon;
revoke all on function public.budget_status(date) from public, anon;
grant execute on function public.month_summary(date) to authenticated;
grant execute on function public.budget_status(date) to authenticated;
