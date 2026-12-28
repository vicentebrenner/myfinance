-- Aviso do resumo do mês no celular, só nos primeiros dias do mês seguinte.
grant create on schema private to authenticated;
set local role authenticated;
create or replace function private.my_alerts(p_today date) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(to_jsonb(n)), '[]') from public.notifications(p_today) n
  where n.kind in ('late', 'due', 'budget_80', 'budget_over', 'warranty')
    or (n.kind = 'closing' and extract(day from coalesce(p_today, public.today_sp())) <= 5)
$$;
reset role;
revoke create on schema private from authenticated;
