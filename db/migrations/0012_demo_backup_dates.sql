-- A demonstração é criada pelo Worker, que limita os pedidos por pessoa.
drop function public.create_demo_user(text);
create function private.new_demo_user(p_language text default 'pt')
returns table (email text, password text)
language plpgsql security definer set search_path = '' as $$
declare
  v_id uuid := gen_random_uuid();
  v_email text := 'demo-' || gen_random_uuid() || '@demo.invalid';
begin
  perform pg_advisory_xact_lock(hashtext('create_demo_user'));
  -- Lotou: saem as que já têm mais de 1 h, em vez de fechar a demonstração para todo mundo.
  if (select count(*) from private.demo_users) >= 500 then
    delete from neon_auth."user" u using private.demo_users d
    where d.user_id = u.id and d.created_at < now() - interval '1 hour';
  end if;
  if (select count(*) from private.demo_users) >= 500
    or (select count(*) from private.demo_users where created_at > now() - interval '1 minute') >= 20 then
    raise exception 'demo_busy';
  end if;
  insert into neon_auth."user" (id, name, email, "emailVerified")
  values (v_id, case p_language when 'en' then 'Guest' else 'Visitante' end, v_email, true);
  insert into neon_auth.account ("accountId", "providerId", "userId", password, "updatedAt")
  values (v_id::text, 'credential', v_id, 'b57d00d68adec970970a1d2e0237e381:3525ea8c7c074d79f74b39c3cd4e8274c04a653ace4f4a3ecb4e9676969996055e3292746a9e1e095a9e0a81e7d45babc1f586530954caa7554328c29785b03e', now());
  insert into private.demo_users (user_id) values (v_id);
  perform private.create_profile(v_id, p_language);
  return query select v_email, 'demonstracao';
end;
$$;
revoke all on function private.new_demo_user(text) from public;
create function public.create_demo_user(p_secret text, p_language text default 'pt')
returns table (email text, password text)
language plpgsql security definer set search_path = '' as $$
begin
  perform private.check_push_secret(p_secret);
  return query select * from private.new_demo_user(p_language);
end;
$$;
revoke all on function public.create_demo_user(text, text) from public;
grant execute on function public.create_demo_user(text, text) to anonymous;

-- Sem limite, a data 'infinity' passava e o histórico não terminava.
alter table public.transactions add constraint transactions_occurred_on_check
  check (occurred_on between '1900-01-01' and '2200-12-31');
alter table public.savings_movements add constraint savings_movements_occurred_on_check
  check (occurred_on between '1900-01-01' and '2200-12-31');
alter table public.recurring_items add constraint recurring_items_start_month_range
  check (start_month between '1900-01-01' and '2200-12-31');

CREATE OR REPLACE FUNCTION public.month_history(p_to date) RETURNS TABLE(month date, income_cents bigint, fixed_cents bigint, variable_cents bigint, saved_cents bigint, withdrawn_cents bigint, realized_cents bigint, accumulated_cents bigint, budget_count integer, over_count integer, closing_status text)
    LANGUAGE sql STABLE
    SET search_path TO ''
    AS $$
  with last_month as (select least(p_to, date '2200-12-01') as m),
  first_month as (
    select greatest(least(
      (select date_trunc('month', min(t.occurred_on))::date from public.transactions t),
      (select min(i.start_month) from public.recurring_items i),
      (select date_trunc('month', min(m.occurred_on))::date from public.savings_movements m)
    ), ((select m from last_month) - interval '20 years')::date) as m
  ),
  months as (
    select g::date as month
    from first_month f, last_month l, generate_series(f.m, l.m, interval '1 month') g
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
  order by i.end_month nulls last, i.name
$$;

-- Sinais para o cron-health: último lote de avisos e última falha de e-mail.
alter table ops.heartbeat
  add column pushed_at timestamptz not null default now(),
  add column mail_failed_at timestamptz;

CREATE OR REPLACE FUNCTION public.take_pushes(p_secret text) RETURNS TABLE(endpoint text, p256dh text, auth text, language text, alerts jsonb)
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  perform private.check_push_secret(p_secret);
  -- O cron-health confere por aqui se os avisos estão rodando.
  update ops.heartbeat set pushed_at = now() where id = 1;
  return query
  with people as (
    select o.user_id from private.push_outbox o
    where o.sent_at is null group by o.user_id order by min(o.queued_at), o.user_id limit 10
  ),
  taken as (
    update private.push_outbox o set sent_at = now()
    from people p where o.user_id = p.user_id and o.sent_at is null
    returning o.user_id, o.alert
  ),
  grouped as (
    select t.user_id, jsonb_agg(t.alert) as alerts from taken t group by t.user_id
  )
  select s.endpoint, s.p256dh, s.auth, p.language, g.alerts
  from grouped g
  join private.push_subscriptions s on s.user_id = g.user_id
  join public.profiles p on p.user_id = g.user_id;
end;
$$;

create function public.mail_failed(p_secret text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.check_push_secret(p_secret);
  update ops.heartbeat set mail_failed_at = now() where id = 1;
end;
$$;
revoke all on function public.mail_failed(text) from public;
grant execute on function public.mail_failed(text) to anonymous;

-- O backup devolve também o que a pessoa disse que não é assinatura e o valor pago das faturas.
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
