-- Garantia da compra: aviso nos 30 dias antes de acabar.
alter table public.transactions
  add column warranty_until date,
  add constraint transactions_warranty_check
    check (warranty_until is null or (kind = 'expense' and warranty_until >= occurred_on));
grant insert (warranty_until), update (warranty_until) on public.transactions to authenticated;
create index transactions_warranty on public.transactions (user_id, warranty_until)
  where warranty_until is not null;

CREATE OR REPLACE FUNCTION public.notifications(p_today date DEFAULT NULL::date) RETURNS TABLE(key text, kind text, ref_id uuid, month date, name text, amount_cents bigint, due_on date)
    LANGUAGE sql STABLE
    SET search_path TO ''
    AS $$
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
    union all
    -- A data na chave: mudar a garantia avisa de novo.
    select 'warranty:' || t.id || ':' || t.warranty_until, 'warranty', t.id,
      date_trunc('month', t.occurred_on)::date, coalesce(t.description, c.name), t.amount_cents, t.warranty_until
    from params p
    join public.transactions t on t.warranty_until between p.today and p.today + 30
    join public.categories c on c.id = t.category_id
  )
  select a.* from alerts a (key, kind, ref_id, month, name, amount_cents, due_on)
  where not exists (select 1 from public.notification_reads r where r.key = a.key)
  order by case a.kind when 'late' then 0 when 'due' then 1 when 'budget_over' then 2
    when 'closing' then 3 when 'budget_80' then 4 when 'goal_behind' then 5
    when 'warranty' then 6 else 7 end,
    a.due_on nulls last, a.name nulls first
$$;

CREATE OR REPLACE FUNCTION public.restore_backup(p_data jsonb) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_user uuid := private.uid();
  v_empty boolean;
  v_category record;
  v_id uuid;
  v_map jsonb := '{}'::jsonb;
  v_items jsonb;
  v_goals jsonb;
  v_months date[];
  v_transactions int;
  v_budgets int;
begin
  if v_user is null then
    raise exception 'not signed in';
  end if;
  if jsonb_typeof(p_data) is distinct from 'object' then
    raise exception 'invalid_backup' using errcode = '22023';
  end if;

  v_empty := not exists (select 1 from public.transactions where user_id = v_user)
    and not exists (select 1 from public.recurring_items where user_id = v_user)
    and not exists (select 1 from public.savings_goals where user_id = v_user);

  for v_category in
    select * from jsonb_to_recordset(coalesce(p_data -> 'categories', '[]')) as c(
      id uuid, name text, sort_order int, archived_at timestamptz, color text, icon text,
      created_at timestamptz)
    order by c.sort_order
  loop
    v_id := null;
    select id into v_id from public.categories
    where user_id = v_user
      and id in (v_category.id, private.restored_id(v_user, v_category.id))
    limit 1;
    -- Conta nova já nasce com as categorias padrão: junta pelo nome.
    if v_id is null and v_category.archived_at is null then
      select id into v_id from public.categories
      where user_id = v_user and archived_at is null and lower(name) = lower(v_category.name);
    end if;
    if v_id is null then
      insert into public.categories (id, user_id, name, sort_order, archived_at, color, icon, created_at)
      values (
        case when exists (select 1 from public.categories where id = v_category.id)
          then private.restored_id(v_user, v_category.id) else v_category.id end,
        v_user, v_category.name,
        v_category.sort_order, v_category.archived_at, v_category.color, v_category.icon,
        coalesce(v_category.created_at, now()))
      returning id into v_id;
    end if;
    v_map := v_map || jsonb_build_object(v_category.id::text, v_id);
  end loop;

  insert into public.transactions (id, user_id, kind, amount_cents, category_id, occurred_on,
    description, created_at, import_id, warranty_until)
  select case when taken.id is null then t.id else private.restored_id(v_user, t.id) end,
    v_user, t.kind, t.amount_cents,
    (v_map ->> t.category_id::text)::uuid, t.occurred_on, t.description,
    coalesce(t.created_at, now()), t.import_id, t.warranty_until
  from jsonb_to_recordset(coalesce(p_data -> 'transactions', '[]')) as t(
    id uuid, kind text, amount_cents bigint, category_id uuid, occurred_on date,
    description text, created_at timestamptz, import_id uuid, warranty_until date)
  left join public.transactions taken on taken.id = t.id
  where taken.user_id is distinct from v_user
    and not exists (
      select 1 from public.transactions own where own.id = private.restored_id(v_user, t.id));
  get diagnostics v_transactions = row_count;

  -- Id no arquivo => id na conta, só do que ainda não está nela.
  select coalesce(jsonb_object_agg(i.id,
      case when taken.id is null then i.id else private.restored_id(v_user, i.id) end), '{}')
  into v_items
  from jsonb_to_recordset(coalesce(p_data -> 'recurring_items', '[]')) as i(id uuid)
  left join public.recurring_items taken on taken.id = i.id
  where taken.user_id is distinct from v_user
    and not exists (
      select 1 from public.recurring_items own where own.id = private.restored_id(v_user, i.id));

  insert into public.recurring_items (id, user_id, kind, schedule, name, category_id, due_day,
    start_month, end_month, installments_total, created_at)
  select (v_items ->> i.id::text)::uuid, v_user, i.kind, i.schedule, i.name,
    (v_map ->> i.category_id::text)::uuid, i.due_day, i.start_month, i.end_month,
    i.installments_total, coalesce(i.created_at, now())
  from jsonb_to_recordset(coalesce(p_data -> 'recurring_items', '[]')) as i(
    id uuid, kind text, schedule text, name text, category_id uuid, due_day smallint,
    start_month date, end_month date, installments_total smallint, created_at timestamptz)
  where v_items ? i.id::text;

  -- Valores e pagamentos só dos fixos que voltaram agora: os que já estavam na conta não mudam.
  insert into public.recurring_amounts (user_id, item_id, effective_month, amount_cents)
  select v_user, (v_items ->> a.item_id::text)::uuid, a.effective_month, a.amount_cents
  from jsonb_to_recordset(coalesce(p_data -> 'recurring_amounts', '[]')) as a(
    item_id uuid, effective_month date, amount_cents bigint)
  where v_items ? a.item_id::text;

  if exists (
    select 1 from jsonb_each_text(v_items) as item
    where not exists (select 1 from public.recurring_amounts a where a.item_id = item.value::uuid)
  ) then
    raise exception 'invalid_backup' using errcode = '22023';
  end if;

  insert into public.recurring_overrides (user_id, item_id, month, amount_cents)
  select v_user, (v_items ->> o.item_id::text)::uuid, o.month, o.amount_cents
  from jsonb_to_recordset(coalesce(p_data -> 'recurring_overrides', '[]')) as o(
    item_id uuid, month date, amount_cents bigint)
  where v_items ? o.item_id::text;

  insert into public.recurring_payments (user_id, item_id, month, paid_on)
  select v_user, (v_items ->> p.item_id::text)::uuid, p.month, p.paid_on
  from jsonb_to_recordset(coalesce(p_data -> 'recurring_payments', '[]')) as p(
    item_id uuid, month date, paid_on date)
  where v_items ? p.item_id::text;

  insert into public.budgets (user_id, category_id, month, amount_cents)
  select v_user, (v_map ->> b.category_id::text)::uuid, b.month, b.amount_cents
  from jsonb_to_recordset(coalesce(p_data -> 'budgets', '[]')) as b(
    category_id uuid, month date, amount_cents bigint)
  on conflict (user_id, category_id, month) do nothing;
  get diagnostics v_budgets = row_count;

  select coalesce(jsonb_object_agg(g.id,
      case when taken.id is null then g.id else private.restored_id(v_user, g.id) end), '{}')
  into v_goals
  from jsonb_to_recordset(coalesce(p_data -> 'savings_goals', '[]')) as g(id uuid)
  left join public.savings_goals taken on taken.id = g.id
  where taken.user_id is distinct from v_user
    and not exists (
      select 1 from public.savings_goals own where own.id = private.restored_id(v_user, g.id));

  insert into public.savings_goals (id, user_id, name, target_cents, deadline_month, archived_at,
    created_at)
  select (v_goals ->> g.id::text)::uuid, v_user, g.name, g.target_cents, g.deadline_month,
    g.archived_at, coalesce(g.created_at, now())
  from jsonb_to_recordset(coalesce(p_data -> 'savings_goals', '[]')) as g(
    id uuid, name text, target_cents bigint, deadline_month date, archived_at timestamptz,
    created_at timestamptz)
  where v_goals ? g.id::text;

  insert into public.savings_movements (id, user_id, goal_id, kind, amount_cents, occurred_on,
    created_at)
  select case when taken.id is null then m.id else private.restored_id(v_user, m.id) end,
    v_user, (v_goals ->> m.goal_id::text)::uuid, m.kind, m.amount_cents,
    m.occurred_on, coalesce(m.created_at, now())
  from jsonb_to_recordset(coalesce(p_data -> 'savings_movements', '[]')) as m(
    id uuid, goal_id uuid, kind text, amount_cents bigint, occurred_on date, created_at timestamptz)
  left join public.savings_movements taken on taken.id = m.id
  where v_goals ? m.goal_id::text;

  -- Caixinha nunca fica negativa, nem por um arquivo alterado na mão.
  if exists (
    select 1 from jsonb_each_text(v_goals) as goal
    join public.savings_movements m on m.goal_id = goal.value::uuid
    group by m.goal_id
    having sum(case m.kind when 'deposit' then m.amount_cents else -m.amount_cents end) < 0
  ) then
    raise exception 'invalid_backup' using errcode = '22023';
  end if;

  with added as (
    insert into public.month_closings (user_id, month, status, closed_at)
    select v_user, c.month, c.status, coalesce(c.closed_at, now())
    from jsonb_to_recordset(coalesce(p_data -> 'month_closings', '[]')) as c(
      month date, status text, closed_at timestamptz)
    on conflict (user_id, month) do nothing
    returning month
  )
  select coalesce(array_agg(month), '{}') into v_months from added;

  insert into public.closing_adjustments (user_id, month, category_id, informed_total_cents,
    launched_at_closing_cents)
  select v_user, a.month, (v_map ->> a.category_id::text)::uuid, a.informed_total_cents,
    a.launched_at_closing_cents
  from jsonb_to_recordset(coalesce(p_data -> 'closing_adjustments', '[]')) as a(
    month date, category_id uuid, informed_total_cents bigint, launched_at_closing_cents bigint)
  where a.month = any (v_months);

  -- Numa conta vazia, a moeda do backup também volta.
  if v_empty then
    update public.profiles
    set currency = coalesce(p_data -> 'profiles' -> 0 ->> 'currency', currency)
    where user_id = v_user;
  end if;

  return jsonb_build_object(
    'transactions', v_transactions,
    'recurring', (select count(*) from jsonb_object_keys(v_items)),
    'goals', (select count(*) from jsonb_object_keys(v_goals)),
    'budgets', v_budgets,
    'closings', cardinality(v_months));
end;
$$;

grant create on schema private to authenticated;
set local role authenticated;
create or replace function private.my_alerts(p_today date) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(to_jsonb(n)), '[]') from public.notifications(p_today) n
  where n.kind in ('late', 'due', 'budget_80', 'budget_over', 'warranty')
$$;
reset role;
revoke create on schema private from authenticated;
