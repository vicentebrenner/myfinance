-- Cartões: a compra conta no mês em que foi feita; a fatura só agrupa e lembra de pagar.
create table public.cards (
  id uuid primary key,
  user_id uuid not null default private.uid() references neon_auth."user" (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 40),
  closing_day smallint not null check (closing_day between 1 and 31),
  due_day smallint not null check (due_day between 1 and 31),
  created_at timestamptz not null default now(),
  unique (id, user_id)
);
create index cards_user on public.cards (user_id);
alter table public.cards enable row level security;
create policy own_rows on public.cards to authenticated
  using (user_id = (select private.uid())) with check (user_id = (select private.uid()));
grant select, delete, insert (id, name, closing_day, due_day), update (name, closing_day, due_day)
  on public.cards to authenticated;
create trigger cards_account_limit after insert on public.cards
  referencing new table as new_rows for each statement
  execute function private.enforce_account_limit('20');

-- O mês é o do vencimento da fatura.
create table public.card_payments (
  user_id uuid not null default private.uid() references neon_auth."user" (id) on delete cascade,
  card_id uuid not null,
  month date not null check (extract(day from month) = 1),
  paid_on date not null,
  primary key (card_id, month),
  foreign key (card_id, user_id) references public.cards (id, user_id) on delete cascade
);
create index card_payments_user on public.card_payments (user_id);
alter table public.card_payments enable row level security;
create policy own_rows on public.card_payments to authenticated
  using (user_id = (select private.uid())) with check (user_id = (select private.uid()));
grant select, delete, insert (card_id, month, paid_on) on public.card_payments to authenticated;
create trigger card_payments_account_limit after insert on public.card_payments
  referencing new table as new_rows for each statement
  execute function private.enforce_account_limit('5000');

-- purchase_id: o mesmo em todas as parcelas de uma compra. Sem o cartão, a compra continua valendo.
alter table public.transactions
  add column card_id uuid,
  add column purchase_id uuid,
  add constraint transactions_card_id_user_id_fkey foreign key (card_id, user_id)
    references public.cards (id, user_id) on delete set null (card_id);
grant insert (card_id, purchase_id), update (card_id) on public.transactions to authenticated;
create index transactions_card on public.transactions (card_id, occurred_on) where card_id is not null;

-- O dia pedido no mês, ou o último dia quando o mês é mais curto.
create function private.day_in_month(p_month date, p_day int) returns date
language sql immutable set search_path = '' as $$
  select least(p_month + (p_day - 1), (p_month + interval '1 month - 1 day')::date)
$$;

-- Primeiro fechamento depois do dia: a compra feita no dia do fechamento já é da próxima fatura.
create function private.next_closing(p_on date, p_closing_day int) returns date
language sql immutable set search_path = '' as $$
  select case when d.this > p_on then d.this
    else private.day_in_month((d.month + interval '1 month')::date, p_closing_day) end
  from (
    select date_trunc('month', p_on)::date as month,
      private.day_in_month(date_trunc('month', p_on)::date, p_closing_day) as this
  ) d
$$;
revoke all on function private.day_in_month(date, int), private.next_closing(date, int) from public;
grant execute on function private.day_in_month(date, int), private.next_closing(date, int) to authenticated;

-- Faturas de cada cartão: as que têm compra e a que está aberta hoje.
create function public.card_bills(p_today date default null)
returns table (card_id uuid, month date, starts_on date, closes_on date, due_on date,
  total_cents bigint, purchases int, paid_on date, status text)
language sql stable set search_path = '' as $$
  with today as (select coalesce(p_today, public.today_sp()) as day),
  sums as (
    select c.id as card_id, private.next_closing(t.occurred_on, c.closing_day) as closes_on,
      sum(case t.kind when 'expense' then t.amount_cents else -t.amount_cents end) as total,
      count(*)::int as purchases
    from public.cards c
    join public.transactions t on t.card_id = c.id
    group by 1, 2
    union all
    select c.id, private.next_closing(today.day, c.closing_day), 0, 0 from public.cards c, today
  ),
  bills as (
    select s.card_id, s.closes_on, sum(s.total)::bigint as total, sum(s.purchases)::int as purchases
    from sums s group by 1, 2
  ),
  dated as (
    select b.*, c.created_at,
      private.day_in_month(
        (date_trunc('month', b.closes_on)
          + case when c.due_day > c.closing_day then interval '0' else interval '1 month' end)::date,
        c.due_day) as due_on,
      private.day_in_month((date_trunc('month', b.closes_on) - interval '1 month')::date, c.closing_day) as starts_on
    from bills b join public.cards c on c.id = b.card_id
  )
  select d.card_id, date_trunc('month', d.due_on)::date, d.starts_on, d.closes_on, d.due_on,
    d.total, d.purchases, p.paid_on,
    case
      when p.paid_on is not null then 'paid'
      when d.closes_on > today.day then 'open'
      -- O que venceu antes de o cartão existir aqui não vira cobrança.
      when d.total <= 0 or d.due_on < (d.created_at at time zone 'America/Sao_Paulo')::date then 'past'
      when d.due_on < today.day then 'late'
      else 'closed'
    end
  from dated d
  cross join today
  left join public.card_payments p
    on p.card_id = d.card_id and p.month = date_trunc('month', d.due_on)::date
  order by 1, 2
$$;
revoke all on function public.card_bills(date) from public;
grant execute on function public.card_bills(date) to authenticated;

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
    when 'closing' then 3 when 'budget_80' then 4 when 'goal_behind' then 5
    when 'warranty' then 6 else 7 end,
    a.due_on nulls last, a.name nulls first
$$;

-- O backup traz também os cartões e o código do banco.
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

  insert into public.card_payments (user_id, card_id, month, paid_on)
  select v_user, (v_cards ->> p.card_id::text)::uuid, p.month, p.paid_on
  from jsonb_to_recordset(coalesce(p_data -> 'card_payments', '[]')) as p(
    card_id uuid, month date, paid_on date)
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
  where n.kind in ('late', 'due', 'budget_80', 'budget_over', 'warranty', 'card_late', 'card_due')
    or (n.kind = 'closing' and extract(day from coalesce(p_today, public.today_sp())) <= 5)
$$;
reset role;
revoke create on schema private from authenticated;

-- Demonstração: parte das compras no cartão, com as faturas fechadas já pagas.
create function private.seed_demo_card_at(p_today date) returns void
language plpgsql set search_path = '' as $$
declare
  v_card uuid := gen_random_uuid();
begin
  if exists (select 1 from public.cards) then
    return;
  end if;
  insert into public.cards (id, name, closing_day, due_day) values (v_card, 'Visa', 25, 5);
  update public.transactions set card_id = v_card
  where kind = 'expense' and occurred_on <= p_today
    and description in ('Spotify', 'iCloud', 'Uber', 'Cinema', 'Show', 'Pizza', 'Supermercado');
  insert into public.card_payments (card_id, month, paid_on)
  select b.card_id, b.month, least(b.due_on, p_today) from public.card_bills(p_today) b
  where b.closes_on <= p_today;
end;
$$;
revoke all on function private.seed_demo_card_at(date) from public;
grant execute on function private.seed_demo_card_at(date) to authenticated;
create or replace function public.seed_demo_data() returns void
language sql set search_path = '' as $$
  select private.translate_defaults('pt');
  select private.seed_demo_data_at(public.today_sp());
  select private.seed_demo_goals_at(public.today_sp());
  select private.seed_demo_card_at(public.today_sp());
  select private.translate_defaults(
    coalesce((select language from public.profiles where user_id = (select private.uid())), 'pt'));
$$;
