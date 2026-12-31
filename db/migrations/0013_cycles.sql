-- Contas que voltam a cada tantos meses (IPVA, IPTU, água bimestral): valem nos primeiros meses de cada volta.
alter table public.recurring_items
  add column every_months smallint check (every_months between 2 and 12),
  drop constraint recurring_items_schedule_check,
  add constraint recurring_items_schedule_check
    check (schedule in ('open_ended', 'fixed_term', 'installment', 'cycle')),
  add constraint recurring_items_every_months_only_cycle check ((schedule = 'cycle') = (every_months is not null));
-- Em quantas vezes se paga: fica na versão, porque muda de um ano para o outro.
alter table public.recurring_amounts add column installments smallint check (installments between 1 and 12);

-- Quantos meses se passaram desde o começo da volta em que o mês cai: 0 é o primeiro.
create function private.cycle_step(p_start date, p_every int, p_month date) returns int
language sql immutable set search_path = '' as $$
  select mod(((extract(year from p_month) - extract(year from p_start)) * 12
    + extract(month from p_month) - extract(month from p_start))::int, p_every)
$$;
revoke all on function private.cycle_step(date, int, date) from public;
grant execute on function private.cycle_step(date, int, date) to authenticated;

CREATE OR REPLACE FUNCTION public.recurring_month_amount(p_item uuid, p_month date) RETURNS bigint
    LANGUAGE sql STABLE
    SET search_path TO ''
    AS $$
  -- Nulo no mês em que o item não vale.
  select coalesce(
    (select o.amount_cents from public.recurring_overrides o where o.item_id = p_item and o.month = p_month),
    a.amount_cents)
  from public.recurring_items i
  cross join lateral (
    select v.amount_cents, v.installments from public.recurring_amounts v
    where v.item_id = p_item and v.effective_month <= p_month
    order by v.effective_month desc limit 1
  ) a
  where i.id = p_item and p_month >= i.start_month and (i.end_month is null or p_month <= i.end_month)
    and (i.every_months is null
      or private.cycle_step(i.start_month, i.every_months, p_month) < coalesce(a.installments, 1))
$$;

drop function public.recurring_status(date, date);
create function public.recurring_status(p_month date, p_today date default null)
returns table (id uuid, kind text, schedule text, name text, category_id uuid, due_day smallint, start_month date,
  end_month date, installments_total smallint, amount_cents bigint, due_on date, installment_number integer,
  status text, paid_on date, every_months smallint, cycle_start date, estimated boolean)
language sql stable set search_path = '' as $$
  select
    i.id, i.kind, i.schedule, i.name, i.category_id, i.due_day, i.start_month, i.end_month,
    case when i.schedule = 'cycle' then coalesce(v.installments, 1::smallint) else i.installments_total end,
    a.cents,
    d.due_on,
    case i.schedule
      when 'installment' then
        ((extract(year from p_month) - extract(year from i.start_month)) * 12
          + extract(month from p_month) - extract(month from i.start_month))::int + 1
      when 'cycle' then private.cycle_step(i.start_month, i.every_months, p_month) + 1
    end,
    case
      when p.item_id is not null then 'paid'
      when i.kind = 'income' then null
      when d.due_on < coalesce(p_today, public.today_sp()) then 'late'
      else 'pending'
    end,
    p.paid_on,
    i.every_months,
    c.start,
    -- O ano novo ainda usa o valor do ano passado.
    coalesce(i.every_months = 12 and c.start > i.start_month and v.effective_month < c.start, false)
  from public.recurring_items i
  cross join lateral (select public.recurring_month_amount(i.id, p_month) as cents) a
  cross join lateral (
    select r.effective_month, r.installments from public.recurring_amounts r
    where r.item_id = i.id and r.effective_month <= p_month
    order by r.effective_month desc limit 1
  ) v
  cross join lateral (
    select (p_month - make_interval(months => private.cycle_step(i.start_month, i.every_months, p_month)))::date as start
  ) c
  cross join lateral (
    -- Mês com menos dias: vence no último dia. Sem dia de vencimento: último dia do mês.
    select make_date(
      extract(year from p_month)::int,
      extract(month from p_month)::int,
      least(coalesce(i.due_day, 31), extract(day from (p_month + interval '1 month - 1 day'))::int)
    ) as due_on
  ) d
  left join public.recurring_payments p on p.item_id = i.id and p.month = p_month
  where a.cents is not null
  order by i.name, i.id
$$;
revoke all on function public.recurring_status(date, date) from public;
grant execute on function public.recurring_status(date, date) to authenticated;

CREATE OR REPLACE FUNCTION public.recurring_commitments(p_month date, p_to date DEFAULT NULL::date) RETURNS TABLE(id uuid, name text, total_cents bigint, end_month date)
    LANGUAGE sql STABLE
    SET search_path TO ''
    AS $$
  select i.id, i.name, sum(public.recurring_month_amount(i.id, m::date))::bigint, i.end_month
  from public.recurring_items i
  cross join generate_series(greatest(p_month, date '1900-01-01'),
    least(coalesce(p_to, (p_month + interval '11 months')::date), date '2200-12-01'), interval '1 month') m
  where i.kind = 'expense' and i.start_month <= m and (i.end_month is null or i.end_month >= m)
  group by i.id, i.name, i.end_month
  having sum(public.recurring_month_amount(i.id, m::date)) is not null
  order by i.end_month nulls last, i.name
$$;

drop function public.create_recurring_item(uuid, text, text, text, date, bigint, uuid, smallint, date, smallint);
create function public.create_recurring_item(p_id uuid, p_kind text, p_schedule text, p_name text, p_start_month date,
  p_amount_cents bigint, p_category_id uuid default null, p_due_day smallint default null, p_end_month date default null,
  p_installments_total smallint default null, p_every_months smallint default null) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := private.uid();
begin
  if v_user is null then
    raise exception 'not signed in' using errcode = 'P0001';
  end if;
  if p_schedule = 'cycle' and coalesce(p_installments_total not between 1 and p_every_months, true) then
    raise exception 'invalid installments' using errcode = '22023';
  end if;

  insert into public.recurring_items
    (id, user_id, kind, schedule, name, category_id, due_day, start_month, end_month, installments_total, every_months)
  values (
    p_id, v_user, p_kind, p_schedule, btrim(p_name), p_category_id, p_due_day, p_start_month,
    case when p_schedule = 'installment' and p_installments_total is not null
      then (p_start_month + make_interval(months => p_installments_total - 1))::date
      else p_end_month end,
    case when p_schedule <> 'cycle' then p_installments_total end,
    p_every_months
  )
  on conflict (id) do nothing;

  if not found then
    return;
  end if;

  insert into public.recurring_amounts (user_id, item_id, effective_month, amount_cents, installments)
  values (v_user, p_id, p_start_month, p_amount_cents, case when p_schedule = 'cycle' then p_installments_total end);
end;
$$;
revoke all on function public.create_recurring_item(uuid, text, text, text, date, bigint, uuid, smallint, date, smallint, smallint) from public;
grant execute on function public.create_recurring_item(uuid, text, text, text, date, bigint, uuid, smallint, date, smallint, smallint) to authenticated;

CREATE OR REPLACE FUNCTION public.mark_paid(p_item uuid, p_month date, p_paid_on date, p_amount_cents bigint DEFAULT NULL::bigint) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_item public.recurring_items;
begin
  select * into v_item from public.recurring_items
  where id = p_item and user_id = private.uid()
  for update;
  if not found then
    raise exception 'item not found' using errcode = 'P0002';
  end if;
  if public.recurring_month_amount(p_item, p_month) is null then
    raise exception 'month outside the item period' using errcode = '22023';
  end if;

  insert into public.recurring_payments (user_id, item_id, month, paid_on)
  values (v_item.user_id, p_item, p_month, p_paid_on)
  on conflict (item_id, month) do update set paid_on = excluded.paid_on;

  if p_amount_cents is not null and p_amount_cents is distinct from public.recurring_month_amount(p_item, p_month) then
    insert into public.recurring_overrides (user_id, item_id, month, amount_cents)
    values (v_item.user_id, p_item, p_month, p_amount_cents)
    on conflict (item_id, month) do update set amount_cents = excluded.amount_cents;
  end if;
end;
$$;

CREATE OR REPLACE FUNCTION public.set_recurring_amount(p_item uuid, p_month date, p_amount_cents bigint, p_scope text) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_item public.recurring_items;
begin
  if p_scope not in ('this_month', 'from_now') then
    raise exception 'invalid scope: %', p_scope using errcode = '22023';
  end if;

  select * into v_item from public.recurring_items
  where id = p_item and user_id = private.uid()
  for update;
  if not found then
    raise exception 'item not found' using errcode = 'P0002';
  end if;

  if public.recurring_month_amount(p_item, p_month) is null then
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

  insert into public.recurring_amounts (user_id, item_id, effective_month, amount_cents, installments)
  select v_item.user_id, p_item, p_month, p_amount_cents, a.installments
  from public.recurring_amounts a
  where a.item_id = p_item and a.effective_month <= p_month
  order by a.effective_month desc limit 1
  on conflict (item_id, effective_month) do update set amount_cents = excluded.amount_cents;
  -- "Daqui pra frente" vale para todos os meses seguintes: versões posteriores saem.
  delete from public.recurring_amounts where item_id = p_item and effective_month > p_month;
  delete from public.recurring_overrides where item_id = p_item and month = p_month;
end;
$$;

-- Muda em quantas vezes se paga a partir da volta em que o mês cai; as anteriores ficam como estão.
create function public.set_recurring_installments(p_item uuid, p_month date, p_installments smallint) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_item public.recurring_items;
  v_first date;
begin
  select * into v_item from public.recurring_items
  where id = p_item and user_id = private.uid()
  for update;
  if not found then
    raise exception 'item not found' using errcode = 'P0002';
  end if;
  if v_item.schedule <> 'cycle' or p_month < v_item.start_month
    or coalesce(p_installments not between 1 and v_item.every_months, true) then
    raise exception 'invalid installments' using errcode = '22023';
  end if;

  v_first := (p_month - make_interval(months => private.cycle_step(v_item.start_month, v_item.every_months, p_month)))::date;
  if exists (
    select 1 from public.recurring_payments p
    where p.item_id = p_item and p.month >= v_first
      and private.cycle_step(v_item.start_month, v_item.every_months, p.month) >= p_installments
  ) then
    raise exception 'paid_installments';
  end if;

  insert into public.recurring_amounts (user_id, item_id, effective_month, amount_cents, installments)
  select v_item.user_id, p_item, v_first, a.amount_cents, p_installments
  from public.recurring_amounts a
  where a.item_id = p_item and a.effective_month <= v_first
  order by a.effective_month desc limit 1
  on conflict (item_id, effective_month) do update set installments = excluded.installments;
  update public.recurring_amounts set installments = p_installments
  where item_id = p_item and effective_month > v_first;
end;
$$;
revoke all on function public.set_recurring_installments(uuid, date, smallint) from public;
grant execute on function public.set_recurring_installments(uuid, date, smallint) to authenticated;

drop function public.update_recurring_item(uuid, text, uuid, smallint, date, bigint, text);
create function public.update_recurring_item(p_item uuid, p_name text, p_category_id uuid, p_due_day smallint,
  p_month date default null, p_amount_cents bigint default null, p_scope text default null,
  p_installments smallint default null) returns void
language plpgsql set search_path = '' as $$
begin
  update public.recurring_items
  set name = p_name, category_id = p_category_id, due_day = p_due_day
  where id = p_item;
  if not found then
    raise exception 'item not found' using errcode = 'P0002';
  end if;

  if p_amount_cents is not null then
    perform public.set_recurring_amount(p_item, p_month, p_amount_cents, p_scope);
  end if;
  if p_installments is not null then
    perform public.set_recurring_installments(p_item, p_month, p_installments);
  end if;
end;
$$;
revoke all on function public.update_recurring_item(uuid, text, uuid, smallint, date, bigint, text, smallint) from public;
grant execute on function public.update_recurring_item(uuid, text, uuid, smallint, date, bigint, text, smallint) to authenticated;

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
    -- No mês anterior, para dar tempo de conferir o valor do ano novo.
    select 'yearly:' || f.id || ':' || to_char(f.month, 'YYYY-MM'), 'yearly', f.id, f.month, f.name, f.amount_cents, f.due_on
    from fixed f, params p where f.estimated and f.month = f.cycle_start and f.month > p.cur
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
    union all
    select 'card_' || k.kind || ':' || b.card_id || ':' || to_char(b.month, 'YYYY-MM'), 'card_' || k.kind,
      b.card_id, b.month, c.name, b.total_cents, b.due_on
    from params p
    cross join lateral public.card_bills(p.today) b
    join public.cards c on c.id = b.card_id
    cross join lateral (select case b.status when 'late' then 'late' else 'due' end as kind) k
    where b.status = 'late' or (b.status = 'closed' and b.due_on <= p.today + 3)
  )
  select a.* from alerts a (key, kind, ref_id, month, name, amount_cents, due_on)
  where not exists (select 1 from public.notification_reads r where r.key = a.key)
  order by case a.kind when 'late' then 0 when 'card_late' then 0 when 'due' then 1 when 'card_due' then 1 when 'budget_over' then 2
    when 'closing' then 3 when 'yearly' then 3 when 'budget_80' then 4 when 'goal_behind' then 5
    when 'warranty' then 6 else 7 end,
    a.due_on nulls last, a.name nulls first
$$;

grant create on schema private to authenticated;
set local role authenticated;
create or replace function private.my_alerts(p_today date) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(to_jsonb(n)), '[]') from public.notifications(p_today) n
  where n.kind in ('late', 'due', 'budget_80', 'budget_over', 'warranty', 'card_late', 'card_due', 'yearly')
    or (n.kind = 'closing' and extract(day from coalesce(p_today, public.today_sp())) <= 5)
$$;
reset role;
revoke create on schema private from authenticated;

-- O backup traz também as contas que voltam a cada tantos meses.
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
  v_card record;
  v_cards jsonb := '{}'::jsonb;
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

  for v_card in
    select * from jsonb_to_recordset(coalesce(p_data -> 'cards', '[]')) as c(
      id uuid, name text, closing_day smallint, due_day smallint, created_at timestamptz)
  loop
    v_id := null;
    select id into v_id from public.cards
    where user_id = v_user and id in (v_card.id, private.restored_id(v_user, v_card.id))
    limit 1;
    if v_id is null then
      insert into public.cards (id, user_id, name, closing_day, due_day, created_at)
      values (
        case when exists (select 1 from public.cards where id = v_card.id)
          then private.restored_id(v_user, v_card.id) else v_card.id end,
        v_user, v_card.name, v_card.closing_day, v_card.due_day, coalesce(v_card.created_at, now()))
      returning id into v_id;
    end if;
    v_cards := v_cards || jsonb_build_object(v_card.id::text, v_id);
  end loop;

  insert into public.card_payments (user_id, card_id, month, paid_on, amount_cents)
  select v_user, (v_cards ->> p.card_id::text)::uuid, p.month, p.paid_on, p.amount_cents
  from jsonb_to_recordset(coalesce(p_data -> 'card_payments', '[]')) as p(
    card_id uuid, month date, paid_on date, amount_cents bigint)
  where v_cards ? p.card_id::text
  on conflict (card_id, month) do nothing;

  insert into public.transactions (id, user_id, kind, amount_cents, category_id, occurred_on,
    description, created_at, import_id, warranty_until, external_id, card_id, purchase_id)
  select case when taken.id is null then t.id else private.restored_id(v_user, t.id) end,
    v_user, t.kind, t.amount_cents,
    (v_map ->> t.category_id::text)::uuid, t.occurred_on, t.description,
    coalesce(t.created_at, now()), t.import_id, t.warranty_until, t.external_id,
    (v_cards ->> t.card_id::text)::uuid, t.purchase_id
  from jsonb_to_recordset(coalesce(p_data -> 'transactions', '[]')) as t(
    id uuid, kind text, amount_cents bigint, category_id uuid, occurred_on date,
    description text, created_at timestamptz, import_id uuid, warranty_until date,
    external_id text, card_id uuid, purchase_id uuid)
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
    start_month, end_month, installments_total, every_months, created_at)
  select (v_items ->> i.id::text)::uuid, v_user, i.kind, i.schedule, i.name,
    (v_map ->> i.category_id::text)::uuid, i.due_day, i.start_month, i.end_month,
    i.installments_total, i.every_months, coalesce(i.created_at, now())
  from jsonb_to_recordset(coalesce(p_data -> 'recurring_items', '[]')) as i(
    id uuid, kind text, schedule text, name text, category_id uuid, due_day smallint,
    start_month date, end_month date, installments_total smallint, every_months smallint,
    created_at timestamptz)
  where v_items ? i.id::text;

  -- Valores e pagamentos só dos fixos que voltaram agora: os que já estavam na conta não mudam.
  insert into public.recurring_amounts (user_id, item_id, effective_month, amount_cents, installments)
  select v_user, (v_items ->> a.item_id::text)::uuid, a.effective_month, a.amount_cents, a.installments
  from jsonb_to_recordset(coalesce(p_data -> 'recurring_amounts', '[]')) as a(
    item_id uuid, effective_month date, amount_cents bigint, installments smallint)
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

  insert into public.dismissed_charges (user_id, key)
  select v_user, d.key
  from jsonb_to_recordset(coalesce(p_data -> 'dismissed_charges', '[]')) as d(key text)
  on conflict do nothing;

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
