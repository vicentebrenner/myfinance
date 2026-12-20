-- Quem já guardou neste mês divide o que falta só pelos meses seguintes. Antes o mês atual continuava
-- contando: guardar 50 de 1.000 em 10 meses pedia 95 por mês, e não 105,56.
create or replace view public.goal_balances with (security_invoker = true) as
  with b as (
    select g.id, g.name, g.target_cents, g.deadline_month, g.archived_at, g.created_at,
      coalesce(sum(s.signed), 0)::bigint as balance_cents,
      count(m.id)::int as movement_count,
      coalesce(sum(s.signed) filter (
        where date_trunc('month', m.occurred_on) = date_trunc('month', public.today_sp())), 0) > 0 as saved_this_month
    from public.savings_goals g
    left join public.savings_movements m on m.goal_id = g.id
    left join lateral (
      select case m.kind when 'deposit' then m.amount_cents else -m.amount_cents end as signed
    ) s on true
    group by g.id
  ), months as (
    select b.*,
      (extract(year from age(b.deadline_month, date_trunc('month', public.today_sp())::date)) * 12
        + extract(month from age(b.deadline_month, date_trunc('month', public.today_sp())::date))
        + case when b.saved_this_month then 0 else 1 end)::int as months_left
    from b
  )
  select id, name, target_cents, deadline_month, archived_at, created_at, balance_cents, movement_count,
    case
      when deadline_month is null or archived_at is not null or balance_cents >= target_cents then null
      when months_left < 1 then target_cents - balance_cents
      else (target_cents - balance_cents + months_left - 1) / months_left
    end::bigint as monthly_cents,
    saved_this_month
  from months;
