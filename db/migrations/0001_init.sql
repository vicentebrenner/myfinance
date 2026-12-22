-- Esquema inicial no Neon: o resultado das 28 migrações do Supabase, com o login do Neon Auth.
SET check_function_bodies = false;

CREATE SCHEMA ops;

CREATE SCHEMA private;

-- Quem está pedindo. Lê o token direto: o auth.uid() do Neon volta vazio na primeira chamada de cada
-- conexão dentro de uma função security definer. `myfinance.uid` só é usado pelos avisos.
create function private.uid() returns uuid
language sql stable as $$
  select coalesce(
    nullif(current_setting('myfinance.uid', true), ''),
    -- Sem conta, o token do Neon traz sub = 'anonymous'.
    nullif(nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub', 'anonymous')
  )::uuid
$$;

-- Contas da demonstração: temporárias, apagadas depois de 24 h.
create table private.demo_users (
  user_id uuid primary key references neon_auth."user"(id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table private.demo_users enable row level security;

create function private.is_demo() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from private.demo_users where user_id = private.uid())
$$;
revoke all on function private.is_demo() from public;
grant execute on function private.is_demo() to authenticated;

CREATE FUNCTION private.add_movement(p_id uuid, p_goal uuid, p_kind text, p_amount_cents bigint, p_on date) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_balance bigint;
begin
  if private.uid() is null then
    raise exception 'not signed in' using errcode = 'P0001';
  end if;
  v_balance := private.lock_goal(p_goal, true);
  if exists (select 1 from public.savings_movements where id = p_id) then
    return;
  end if;
  if p_kind = 'withdrawal' and p_amount_cents > v_balance then
    raise exception 'goal_insufficient';
  end if;
  insert into public.savings_movements (id, user_id, goal_id, kind, amount_cents, occurred_on)
  values (p_id, private.uid(), p_goal, p_kind, p_amount_cents, p_on);
end;
$$;

CREATE FUNCTION private.category_look() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO ''
    AS $$
declare
  v_color text;
  v_icon text;
begin
  select t.color, t.icon into v_color, v_icon
  from (values
    ('assinaturas', 'subscriptions', 'purple', 'repeat'),
    ('contas', 'bills', 'blue', 'receipt'),
    ('impostos', 'taxes', 'gray', 'landmark'),
    ('educação', 'education', 'indigo', 'book'),
    ('lazer', 'leisure', 'pink', 'ticket'),
    ('moradia', 'housing', 'brown', 'home'),
    ('mercado', 'groceries', 'green', 'cart'),
    ('alimentação', 'dining', 'orange', 'food'),
    ('saúde', 'health', 'red', 'heart'),
    ('transporte', 'transport', 'teal', 'car'),
    ('outros', 'other', 'yellow', 'tag')
  ) as t(pt, en, color, icon)
  where lower(btrim(new.name)) in (t.pt, t.en);
  new.color := coalesce(new.color, v_color,
    (array['green', 'blue', 'orange', 'purple', 'teal', 'pink', 'indigo', 'red', 'yellow', 'brown'])
      [1 + abs(coalesce(new.sort_order, 0)) % 10]);
  new.icon := coalesce(new.icon, v_icon, 'tag');
  return new;
end;
$$;

CREATE FUNCTION private.check_push_secret(p_secret text) RETURNS void
    LANGUAGE plpgsql STABLE
    SET search_path TO ''
    AS $$
begin
  if encode(sha256(convert_to(coalesce(p_secret, ''), 'utf8')), 'hex') <> 'be790774422c6cdf47b38af1b7f0a5d26fbc4029c235ac82f196dde1e23b3ab6' then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
end;
$$;

CREATE FUNCTION private.default_names() RETURNS TABLE(pt text, en text, demo boolean)
    LANGUAGE sql IMMUTABLE
    SET search_path TO ''
    AS $$
  values
    ('Assinaturas', 'Subscriptions', false),
    ('Contas', 'Bills', false),
    ('Impostos', 'Taxes', false),
    ('Educação', 'Education', false),
    ('Lazer', 'Leisure', false),
    ('Moradia', 'Housing', false),
    ('Mercado', 'Groceries', false),
    ('Alimentação', 'Dining', false),
    ('Saúde', 'Health', false),
    ('Transporte', 'Transport', false),
    ('Outros', 'Other', false),
    ('Visitante', 'Guest', true),
    ('Salário', 'Salary', true),
    ('Aluguel', 'Rent', true),
    ('Celular', 'Cell phone', true),
    ('Notebook', 'Laptop', true),
    ('Supermercado', 'Supermarket', true),
    ('Feira', 'Farmers market', true),
    ('Almoço', 'Lunch', true),
    ('Cinema', 'Movies', true),
    ('Combustível', 'Fuel', true),
    ('Farmácia', 'Pharmacy', true),
    ('Show', 'Concert', true),
    ('Freela', 'Freelance work', true),
    ('Reserva de emergência', 'Emergency fund', true),
    ('Viagem', 'Trip', true);
$$;

CREATE FUNCTION private.enforce_account_limit() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $_$
declare
  v_user uuid;
  v_count int;
begin
  select user_id into v_user from new_rows limit 1;
  if v_user is null then
    return null;
  end if;
  execute format('select count(*) from public.%I where user_id = $1', tg_table_name) into v_count using v_user;
  if v_count > tg_argv[0]::int then
    raise exception 'account_limit' using detail = tg_table_name;
  end if;
  return null;
end;
$_$;

CREATE FUNCTION private.lock_goal(p_goal uuid, p_open boolean) RETURNS bigint
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_archived timestamptz;
begin
  select archived_at into v_archived from public.savings_goals
  where id = p_goal and user_id = private.uid() for update;
  if not found then
    raise exception 'goal not found' using errcode = 'P0002';
  end if;
  if p_open and v_archived is not null then
    raise exception 'goal_archived';
  end if;
  return (select coalesce(sum(case kind when 'deposit' then amount_cents else -amount_cents end), 0)
    from public.savings_movements where goal_id = p_goal);
end;
$$;

CREATE FUNCTION private.restored_id(p_user uuid, p_id uuid) RETURNS uuid
    LANGUAGE sql IMMUTABLE
    SET search_path TO ''
    AS $$
  select pg_catalog.md5(p_user::text || p_id::text)::uuid;
$$;

CREATE FUNCTION private.seed_demo_data_at(p_today date) RETURNS void
    LANGUAGE plpgsql
    SET search_path TO ''
    AS $$
declare
  v_user uuid := private.uid();
  v_today date := p_today;
  v_month date := date_trunc('month', v_today)::date;
  v_start date := (date_trunc('month', v_today) - interval '2 months')::date;
  v_item record;
  v_tx record;
  v_m date;
begin
  if v_user is null or not private.is_demo() then
    raise exception 'not_anonymous';
  end if;
  -- Duas chamadas ao mesmo tempo (duas abas) semeariam duas vezes: a segunda espera a primeira.
  perform pg_advisory_xact_lock(hashtext(v_user::text));
  if exists (select 1 from public.transactions where user_id = v_user)
    or exists (select 1 from public.recurring_items where user_id = v_user)
    or exists (select 1 from public.budgets where user_id = v_user) then
    return;
  end if;

  update public.profiles set onboarding_done = true, display_name = 'Visitante' where user_id = v_user;

  perform public.create_recurring_item(gen_random_uuid(), 'income', 'open_ended', 'Salário', v_start,
    520000, null, 5::smallint);

  for v_item in
    select gen_random_uuid() as id, t.* from (values
      ('Aluguel', 'Moradia', 150000, 10, 'open_ended', null::smallint),
      ('Internet', 'Contas', 9990, 15, 'open_ended', null),
      ('Celular', 'Contas', 4990, 20, 'open_ended', null),
      ('Streaming', 'Assinaturas', 3990, 12, 'open_ended', null),
      ('Notebook', 'Outros', 35000, 8, 'installment', 10::smallint)
    ) as t(name, category, amount, due_day, schedule, installments)
  loop
    perform public.create_recurring_item(v_item.id, 'expense', v_item.schedule, v_item.name, v_start,
      v_item.amount::bigint,
      (select id from public.categories where user_id = v_user and name = v_item.category),
      v_item.due_day::smallint, null, v_item.installments);
    for i in 0..2 loop
      v_m := (v_start + make_interval(months => i))::date;
      -- No mês atual, paga só o que já venceu; o Streaming fica atrasado de propósito.
      if v_m < v_month or (v_item.due_day < extract(day from v_today) and v_item.name <> 'Streaming') then
        perform public.mark_paid(v_item.id, v_m, (v_m + (v_item.due_day - 1))::date);
      end if;
    end loop;
  end loop;

  for i in 0..2 loop
    v_m := (v_start + make_interval(months => i))::date;
    for v_tx in
      select * from (values
        (2, 'Mercado', 18740, 'Supermercado'),
        (4, 'Transporte', 2350, 'Uber'),
        (6, 'Alimentação', 4590, 'Almoço'),
        (9, 'Mercado', 9615, 'Feira'),
        (11, 'Lazer', 6000, 'Cinema'),
        (14, 'Transporte', 25000, 'Combustível'),
        (17, 'Mercado', 21330, 'Supermercado'),
        (19, 'Saúde', 8990, 'Farmácia'),
        (23, 'Lazer', 12000, 'Show'),
        (26, 'Alimentação', 7850, 'Pizza')
      ) as t(day, category, amount, description)
      where v_m < v_month or t.day <= extract(day from v_today)
    loop
      insert into public.transactions (id, kind, amount_cents, category_id, occurred_on, description)
      values (gen_random_uuid(), 'expense', v_tx.amount,
        (select id from public.categories where user_id = v_user and name = v_tx.category),
        (v_m + (v_tx.day - 1))::date, v_tx.description);
    end loop;

    perform public.set_budget((select id from public.categories where user_id = v_user and name = b.name),
      v_m, b.amount)
    from (values ('Mercado', 90000::bigint), ('Lazer', 30000::bigint), ('Transporte', 40000::bigint)) as b(name, amount);
  end loop;

  insert into public.transactions (id, kind, amount_cents, occurred_on, description)
  values (gen_random_uuid(), 'income', 80000, (v_start + interval '1 month' + interval '19 days')::date, 'Freela');
end;
$$;

CREATE FUNCTION private.seed_demo_goals_at(p_today date) RETURNS void
    LANGUAGE plpgsql
    SET search_path TO ''
    AS $$
declare
  v_user uuid := private.uid();
  v_start date := (date_trunc('month', p_today) - interval '2 months')::date;
  v_reserve uuid := gen_random_uuid();
  v_trip uuid := gen_random_uuid();
begin
  if v_user is null or not private.is_demo() then
    raise exception 'not_anonymous';
  end if;
  perform pg_advisory_xact_lock(hashtext(v_user::text));
  if exists (select 1 from public.savings_goals where user_id = v_user) then
    return;
  end if;

  insert into public.savings_goals (id, name, target_cents, deadline_month) values
    (v_reserve, 'Reserva de emergência', 1500000, null),
    (v_trip, 'Viagem', 600000, (date_trunc('month', p_today) + interval '8 months')::date);
  for i in 0..2 loop
    perform public.goal_deposit(gen_random_uuid(), v_reserve, 50000,
      least((v_start + make_interval(months => i, days => 4))::date, p_today));
    perform public.goal_deposit(gen_random_uuid(), v_trip, 30000,
      least((v_start + make_interval(months => i, days => 4))::date, p_today));
  end loop;
end;
$$;

CREATE FUNCTION private.translate_defaults(p_language text) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_user uuid := private.uid();
begin
  update public.categories c set name = n.new_name
  from (
    select case p_language when 'en' then pt else en end as old_name,
      case p_language when 'en' then en else pt end as new_name
    from private.default_names() where not demo
  ) n
  where c.user_id = v_user and c.name = n.old_name
    and not exists (
      select 1 from public.categories o where o.user_id = v_user and lower(o.name) = lower(n.new_name)
    );

  if not private.is_demo() then
    return;
  end if;

  update public.profiles t set display_name = case p_language when 'en' then n.en else n.pt end
  from private.default_names() n
  where n.demo and t.user_id = v_user
    and t.display_name = case p_language when 'en' then n.pt else n.en end;
  update public.recurring_items t set name = case p_language when 'en' then n.en else n.pt end
  from private.default_names() n
  where n.demo and t.user_id = v_user and t.name = case p_language when 'en' then n.pt else n.en end;
  update public.transactions t set description = case p_language when 'en' then n.en else n.pt end
  from private.default_names() n
  where n.demo and t.user_id = v_user
    and t.description = case p_language when 'en' then n.pt else n.en end;
  update public.savings_goals t set name = case p_language when 'en' then n.en else n.pt end
  from private.default_names() n
  where n.demo and t.user_id = v_user and t.name = case p_language when 'en' then n.pt else n.en end;
end;
$$;

CREATE FUNCTION public.budget_status(p_month date) RETURNS TABLE(category_id uuid, name text, sort_order integer, budget_cents bigint, spent_cents bigint, status text)
    LANGUAGE sql STABLE
    SET search_path TO ''
    AS $$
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

CREATE FUNCTION public.close_goal(p_goal uuid) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_balance bigint;
begin
  v_balance := private.lock_goal(p_goal, true);
  if v_balance > 0 then
    insert into public.savings_movements (id, user_id, goal_id, kind, amount_cents, occurred_on)
    values (gen_random_uuid(), private.uid(), p_goal, 'withdrawal', v_balance, public.today_sp());
  end if;
  update public.savings_goals set archived_at = now() where id = p_goal;
end;
$$;

CREATE FUNCTION public.close_month(p_month date, p_adjustments jsonb DEFAULT '[]'::jsonb) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_user uuid := private.uid();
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

CREATE FUNCTION public.copy_budget(p_from date, p_to date) RETURNS integer
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_count int;
begin
  insert into public.budgets (user_id, category_id, month, amount_cents)
  select b.user_id, b.category_id, p_to, b.amount_cents
  from public.budgets b
  join public.categories c on c.id = b.category_id and c.user_id = b.user_id
  where b.user_id = private.uid() and b.month = p_from and c.archived_at is null
  on conflict (user_id, category_id, month) do nothing;

  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

CREATE FUNCTION public.create_recurring_item(p_id uuid, p_kind text, p_schedule text, p_name text, p_start_month date, p_amount_cents bigint, p_category_id uuid DEFAULT NULL::uuid, p_due_day smallint DEFAULT NULL::smallint, p_end_month date DEFAULT NULL::date, p_installments_total smallint DEFAULT NULL::smallint) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_user uuid := private.uid();
begin
  if v_user is null then
    raise exception 'not signed in' using errcode = 'P0001';
  end if;

  insert into public.recurring_items
    (id, user_id, kind, schedule, name, category_id, due_day, start_month, end_month, installments_total)
  values (
    p_id, v_user, p_kind, p_schedule, btrim(p_name), p_category_id, p_due_day, p_start_month,
    case when p_schedule = 'installment' and p_installments_total is not null
      then (p_start_month + make_interval(months => p_installments_total - 1))::date
      else p_end_month end,
    p_installments_total
  )
  on conflict (id) do nothing;

  if not found then
    return;
  end if;

  insert into public.recurring_amounts (user_id, item_id, effective_month, amount_cents)
  values (v_user, p_id, p_start_month, p_amount_cents);
end;
$$;

CREATE FUNCTION public.delete_goal_movement(p_id uuid) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_move public.savings_movements;
  v_balance bigint;
begin
  select * into v_move from public.savings_movements where id = p_id and user_id = private.uid();
  if not found then
    raise exception 'movement not found' using errcode = 'P0002';
  end if;
  v_balance := private.lock_goal(v_move.goal_id, true);
  if v_move.kind = 'deposit' and v_balance - v_move.amount_cents < 0 then
    raise exception 'goal_negative';
  end if;
  delete from public.savings_movements where id = p_id;
end;
$$;

CREATE FUNCTION public.drop_pushes(p_secret text, p_endpoints text[]) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  perform private.check_push_secret(p_secret);
  delete from private.push_subscriptions where endpoint = any (p_endpoints);
end;
$$;

CREATE FUNCTION public.end_recurring_item(p_item uuid, p_last_month date) RETURNS void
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

  if p_last_month < v_item.start_month then
    raise exception 'end before the start' using errcode = '22023';
  end if;
  if v_item.schedule = 'installment'
    and p_last_month > (v_item.start_month + make_interval(months => v_item.installments_total - 1))::date then
    raise exception 'end after the last installment' using errcode = '22023';
  end if;

  update public.recurring_items set end_month = p_last_month where id = p_item;
end;
$$;

CREATE FUNCTION public.enforce_demo_limits() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_count int;
  v_max int;
  v_detail text;
begin
  if not private.is_demo() then
    return new;
  end if;

  -- Upsert de algo que já existe (teto do mês, pagamento do mês) não cria linha: não conta.
  -- IF aninhado: o NEW de cada tabela só tem as próprias colunas.
  if tg_table_name = 'budgets' then
    if exists (select 1 from public.budgets
      where user_id = new.user_id and category_id = new.category_id and month = new.month) then
      return new;
    end if;
  elsif tg_table_name = 'recurring_payments' then
    if exists (select 1 from public.recurring_payments where item_id = new.item_id and month = new.month) then
      return new;
    end if;
  elsif tg_table_name = 'recurring_overrides' then
    if exists (select 1 from public.recurring_overrides where item_id = new.item_id and month = new.month) then
      return new;
    end if;
  elsif tg_table_name = 'recurring_amounts' then
    if exists (select 1 from public.recurring_amounts
      where item_id = new.item_id and effective_month = new.effective_month) then
      return new;
    end if;
  end if;

  perform pg_advisory_xact_lock(hashtext('demo_limit:' || tg_table_name || ':' || new.user_id::text));

  case tg_table_name
    when 'transactions' then
      v_max := 300; v_detail := 'transactions';
      select count(*) into v_count from public.transactions where user_id = new.user_id;
    when 'recurring_items' then
      v_max := 30; v_detail := 'recurring';
      select count(*) into v_count from public.recurring_items where user_id = new.user_id;
    when 'categories' then
      v_max := 30; v_detail := 'categories';
      select count(*) into v_count from public.categories where user_id = new.user_id;
    when 'budgets' then
      v_max := 200; v_detail := 'budgets';
      select count(*) into v_count from public.budgets where user_id = new.user_id;
    when 'recurring_payments' then
      v_max := 500; v_detail := 'payments';
      select count(*) into v_count from public.recurring_payments where user_id = new.user_id;
    when 'savings_goals' then
      v_max := 10; v_detail := 'goals';
      select count(*) into v_count from public.savings_goals where user_id = new.user_id;
    when 'savings_movements' then
      v_max := 100; v_detail := 'movements';
      select count(*) into v_count from public.savings_movements where user_id = new.user_id;
    else
      -- Versões e ajustes "só este mês" juntos.
      v_max := 500; v_detail := 'amounts';
      select (select count(*) from public.recurring_amounts where user_id = new.user_id)
        + (select count(*) from public.recurring_overrides where user_id = new.user_id) into v_count;
  end case;

  if v_count >= v_max then
    raise exception 'demo_limit' using detail = v_detail;
  end if;
  return new;
end;
$$;

CREATE FUNCTION public.forecast(p_months integer DEFAULT 6, p_today date DEFAULT NULL::date) RETURNS TABLE(month date, income_cents bigint, fixed_cents bigint, budget_cents bigint, variable_cents bigint, saved_cents bigint, withdrawn_cents bigint, forecast_cents bigint, budget_estimated boolean)
    LANGUAGE sql STABLE
    SET search_path TO ''
    AS $$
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

CREATE FUNCTION public.goal_deposit(p_id uuid, p_goal uuid, p_amount_cents bigint, p_on date) RETURNS void
    LANGUAGE sql SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select private.add_movement(p_id, p_goal, 'deposit', p_amount_cents, p_on);
$$;

CREATE FUNCTION public.goal_withdraw(p_id uuid, p_goal uuid, p_amount_cents bigint, p_on date) RETURNS void
    LANGUAGE sql SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select private.add_movement(p_id, p_goal, 'withdrawal', p_amount_cents, p_on);
$$;

CREATE FUNCTION public.keepalive() RETURNS void
    LANGUAGE sql SECURITY DEFINER
    SET search_path TO ''
    AS $$
  update ops.heartbeat set pinged_at = now() where id = 1;
$$;

CREATE TABLE public.transactions (
    id uuid NOT NULL,
    user_id uuid DEFAULT private.uid() NOT NULL,
    kind text NOT NULL,
    amount_cents bigint NOT NULL,
    category_id uuid,
    occurred_on date NOT NULL,
    description text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    import_id uuid,
    CONSTRAINT transactions_amount_cents_check CHECK (((amount_cents >= 1) AND (amount_cents <= 1000000000))),
    CONSTRAINT transactions_check CHECK (((kind = 'expense'::text) = (category_id IS NOT NULL))),
    CONSTRAINT transactions_description_check CHECK ((char_length(description) <= 140)),
    CONSTRAINT transactions_kind_check CHECK ((kind = ANY (ARRAY['expense'::text, 'income'::text])))
);

CREATE FUNCTION public.list_transactions(p_from date, p_to date, p_kind text DEFAULT NULL::text, p_category_id uuid DEFAULT NULL::uuid, p_search text DEFAULT NULL::text, p_sort text DEFAULT 'date_desc'::text, p_after_date date DEFAULT NULL::date, p_after_amount bigint DEFAULT NULL::bigint, p_after_id uuid DEFAULT NULL::uuid, p_limit integer DEFAULT 50) RETURNS SETOF public.transactions
    LANGUAGE plpgsql STABLE
    SET search_path TO ''
    AS $$
declare
  pattern text := '%' || replace(replace(replace(coalesce(p_search, ''), '\', '\\'), '%', '\%'), '_', '\_') || '%';
begin
  if p_sort not in ('date_desc', 'date_asc', 'amount_desc', 'amount_asc') then
    raise exception 'invalid sort: %', p_sort using errcode = '22023';
  end if;

  return query
  select t.*
  from public.transactions t
  where t.occurred_on between p_from and p_to
    and (p_kind is null or t.kind = p_kind)
    and (p_category_id is null or t.category_id = p_category_id)
    and (coalesce(p_search, '') = '' or t.description ilike pattern)
    and (p_after_id is null or case p_sort
      when 'date_desc' then (t.occurred_on, t.id) < (p_after_date, p_after_id)
      when 'date_asc' then (t.occurred_on, t.id) > (p_after_date, p_after_id)
      when 'amount_desc' then (t.amount_cents, t.id) < (p_after_amount, p_after_id)
      else (t.amount_cents, t.id) > (p_after_amount, p_after_id)
    end)
  order by
    case when p_sort = 'date_desc' then t.occurred_on end desc,
    case when p_sort = 'date_asc' then t.occurred_on end,
    case when p_sort = 'amount_desc' then t.amount_cents end desc,
    case when p_sort = 'amount_asc' then t.amount_cents end,
    case when p_sort in ('date_desc', 'amount_desc') then t.id end desc,
    case when p_sort in ('date_asc', 'amount_asc') then t.id end
  limit least(greatest(coalesce(p_limit, 50), 1), 100);
end;
$$;

CREATE FUNCTION public.mark_notifications_read(p_keys text[]) RETURNS void
    LANGUAGE sql
    SET search_path TO ''
    AS $$
  insert into public.notification_reads (key)
  select n.key from public.notifications() n where n.key = any(p_keys)
  on conflict do nothing
$$;

CREATE FUNCTION public.mark_paid(p_item uuid, p_month date, p_paid_on date, p_amount_cents bigint DEFAULT NULL::bigint) RETURNS void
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
  if p_month < v_item.start_month or (v_item.end_month is not null and p_month > v_item.end_month) then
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

CREATE FUNCTION public.month_history(p_to date) RETURNS TABLE(month date, income_cents bigint, fixed_cents bigint, variable_cents bigint, saved_cents bigint, withdrawn_cents bigint, realized_cents bigint, accumulated_cents bigint, budget_count integer, over_count integer, closing_status text)
    LANGUAGE sql STABLE
    SET search_path TO ''
    AS $$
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

CREATE FUNCTION public.month_spending(p_month date) RETURNS TABLE(category_id uuid, launched_cents bigint, informed_cents bigint, considered_cents bigint, adjusted boolean)
    LANGUAGE sql STABLE
    SET search_path TO ''
    AS $$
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

CREATE FUNCTION public.month_summary(p_month date) RETURNS TABLE(income_cents bigint, fixed_cents bigint, variable_cents bigint, saved_cents bigint, withdrawn_cents bigint, realized_cents bigint, forecast_cents bigint)
    LANGUAGE sql STABLE
    SET search_path TO ''
    AS $$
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

CREATE FUNCTION public.notifications(p_today date DEFAULT NULL::date) RETURNS TABLE(key text, kind text, ref_id uuid, month date, name text, amount_cents bigint, due_on date)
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
  )
  select a.* from alerts a (key, kind, ref_id, month, name, amount_cents, due_on)
  where not exists (select 1 from public.notification_reads r where r.key = a.key)
  order by case a.kind when 'late' then 0 when 'due' then 1 when 'budget_over' then 2
    when 'closing' then 3 when 'budget_80' then 4 when 'goal_behind' then 5 else 6 end,
    a.due_on nulls last, a.name nulls first
$$;

CREATE FUNCTION public.recurring_commitments(p_month date, p_to date DEFAULT NULL::date) RETURNS TABLE(id uuid, name text, total_cents bigint, end_month date)
    LANGUAGE sql STABLE
    SET search_path TO ''
    AS $$
  select i.id, i.name, sum(public.recurring_month_amount(i.id, m::date))::bigint, i.end_month
  from public.recurring_items i
  cross join generate_series(p_month, coalesce(p_to, (p_month + interval '11 months')::date), interval '1 month') m
  where i.kind = 'expense' and i.start_month <= m and (i.end_month is null or i.end_month >= m)
  group by i.id, i.name, i.end_month
  order by i.end_month nulls last, i.name
$$;

CREATE FUNCTION public.recurring_month_amount(p_item uuid, p_month date) RETURNS bigint
    LANGUAGE sql STABLE
    SET search_path TO ''
    AS $$
  select case when exists (
      select 1 from public.recurring_items i
      where i.id = p_item and p_month >= i.start_month and (i.end_month is null or p_month <= i.end_month)
    ) then coalesce(
      (select o.amount_cents from public.recurring_overrides o where o.item_id = p_item and o.month = p_month),
      (select a.amount_cents from public.recurring_amounts a
        where a.item_id = p_item and a.effective_month <= p_month
        order by a.effective_month desc limit 1)
    )
  end
$$;

CREATE FUNCTION public.recurring_status(p_month date, p_today date DEFAULT NULL::date) RETURNS TABLE(id uuid, kind text, schedule text, name text, category_id uuid, due_day smallint, start_month date, end_month date, installments_total smallint, amount_cents bigint, due_on date, installment_number integer, status text, paid_on date)
    LANGUAGE sql STABLE
    SET search_path TO ''
    AS $$
  select
    i.id, i.kind, i.schedule, i.name, i.category_id, i.due_day, i.start_month, i.end_month,
    i.installments_total,
    public.recurring_month_amount(i.id, p_month),
    d.due_on,
    case when i.schedule = 'installment' then
      ((extract(year from p_month) - extract(year from i.start_month)) * 12
        + extract(month from p_month) - extract(month from i.start_month))::int + 1
    end,
    case
      when p.item_id is not null then 'paid'
      when i.kind = 'income' then null
      when d.due_on < coalesce(p_today, public.today_sp()) then 'late'
      else 'pending'
    end,
    p.paid_on
  from public.recurring_items i
  cross join lateral (
    -- Mês com menos dias: vence no último dia. Sem dia de vencimento: último dia do mês.
    select make_date(
      extract(year from p_month)::int,
      extract(month from p_month)::int,
      least(coalesce(i.due_day, 31), extract(day from (p_month + interval '1 month - 1 day'))::int)
    ) as due_on
  ) d
  left join public.recurring_payments p on p.item_id = i.id and p.month = p_month
  where i.start_month <= p_month and (i.end_month is null or i.end_month >= p_month)
  order by i.name, i.id
$$;

CREATE FUNCTION public.remove_push_subscription(p_endpoint text DEFAULT NULL::text) RETURNS void
    LANGUAGE sql SECURITY DEFINER
    SET search_path TO ''
    AS $$
  delete from private.push_subscriptions
  where user_id = private.uid() and (p_endpoint is null or endpoint = p_endpoint);
$$;

CREATE FUNCTION public.reopen_month(p_month date) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  update public.month_closings set status = 'reopened'
  where user_id = private.uid() and month = p_month and status = 'closed';
  if not found then
    raise exception 'closing not found' using errcode = 'P0002';
  end if;
end;
$$;

CREATE FUNCTION public.reorder_categories(p_ids uuid[]) RETURNS void
    LANGUAGE sql
    SET search_path TO ''
    AS $$
  update public.categories
  set sort_order = array_position(p_ids, id)
  where id = any (p_ids);
$$;

CREATE FUNCTION public.restore_backup(p_data jsonb) RETURNS jsonb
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
    description, created_at, import_id)
  select case when taken.id is null then t.id else private.restored_id(v_user, t.id) end,
    v_user, t.kind, t.amount_cents,
    (v_map ->> t.category_id::text)::uuid, t.occurred_on, t.description,
    coalesce(t.created_at, now()), t.import_id
  from jsonb_to_recordset(coalesce(p_data -> 'transactions', '[]')) as t(
    id uuid, kind text, amount_cents bigint, category_id uuid, occurred_on date,
    description text, created_at timestamptz, import_id uuid)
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

CREATE FUNCTION public.save_push_subscription(p_endpoint text, p_p256dh text, p_auth text) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_user uuid := private.uid();
begin
  if v_user is null or private.is_demo() then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  -- O aparelho é de quem entrou nele por último.
  insert into private.push_subscriptions (endpoint, user_id, p256dh, auth)
  values (p_endpoint, v_user, p_p256dh, p_auth)
  on conflict (endpoint) do update
    set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth, created_at = now();
  -- Até 4 aparelhos: entra o novo, sai o mais antigo.
  delete from private.push_subscriptions
  where user_id = v_user and endpoint <> p_endpoint and endpoint not in (
    select s.endpoint from private.push_subscriptions s
    where s.user_id = v_user and s.endpoint <> p_endpoint
    order by s.created_at desc limit 3
  );
end;
$$;

CREATE FUNCTION public.seed_default_categories(p_user uuid, p_language text DEFAULT 'pt'::text) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  if exists (select 1 from public.categories where user_id = p_user) then
    return;
  end if;
  insert into public.categories (user_id, name, sort_order)
  select p_user, case p_language when 'en' then t.en else t.pt end, t.ord::int
  from private.default_names() with ordinality as t(pt, en, demo, ord)
  where not t.demo;
end;
$$;

CREATE FUNCTION public.seed_demo_data() RETURNS void
    LANGUAGE sql
    SET search_path TO ''
    AS $$
  select private.translate_defaults('pt');
  select private.seed_demo_data_at(public.today_sp());
  select private.seed_demo_goals_at(public.today_sp());
  select private.translate_defaults(
    coalesce((select language from public.profiles where user_id = (select private.uid())), 'pt'));
$$;

CREATE FUNCTION public.set_budget(p_category_id uuid, p_month date, p_amount_cents bigint) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_user uuid := private.uid();
begin
  if v_user is null then
    raise exception 'not signed in' using errcode = 'P0001';
  end if;

  if exists (
    select 1 from public.categories
    where id = p_category_id and user_id = v_user and archived_at is not null
  ) then
    raise exception 'category_archived' using errcode = '22023';
  end if;

  insert into public.budgets (user_id, category_id, month, amount_cents)
  values (v_user, p_category_id, p_month, p_amount_cents)
  on conflict (user_id, category_id, month) do update set amount_cents = excluded.amount_cents;
end;
$$;

CREATE FUNCTION public.set_language(p_language text) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_user uuid := private.uid();
begin
  if v_user is null then
    raise exception 'not signed in';
  end if;
  if p_language is null or p_language not in ('pt', 'en') then
    raise exception 'invalid_language' using errcode = '22023';
  end if;
  update public.profiles set language = p_language where user_id = v_user;
  perform private.translate_defaults(p_language);
end;
$$;

CREATE FUNCTION public.set_recurring_amount(p_item uuid, p_month date, p_amount_cents bigint, p_scope text) RETURNS void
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

  if p_month < v_item.start_month or (v_item.end_month is not null and p_month > v_item.end_month) then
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

  insert into public.recurring_amounts (user_id, item_id, effective_month, amount_cents)
  values (v_item.user_id, p_item, p_month, p_amount_cents)
  on conflict (item_id, effective_month) do update set amount_cents = excluded.amount_cents;
  -- "Daqui pra frente" vale para todos os meses seguintes: versões posteriores saem.
  delete from public.recurring_amounts where item_id = p_item and effective_month > p_month;
  delete from public.recurring_overrides where item_id = p_item and month = p_month;
end;
$$;

CREATE FUNCTION public.set_updated_at() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO ''
    AS $$
begin
  new.updated_at = now();
  return new;
end;
$$;

CREATE FUNCTION public.take_pushes(p_secret text) RETURNS TABLE(endpoint text, p256dh text, auth text, language text, alerts jsonb)
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  perform private.check_push_secret(p_secret);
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

CREATE FUNCTION public.today_sp(p_now timestamp with time zone DEFAULT now()) RETURNS date
    LANGUAGE sql STABLE
    SET search_path TO ''
    AS $$
  select (p_now at time zone 'America/Sao_Paulo')::date
$$;

CREATE FUNCTION public.update_goal_movement(p_id uuid, p_amount_cents bigint) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_move public.savings_movements;
  v_balance bigint;
begin
  select * into v_move from public.savings_movements where id = p_id and user_id = private.uid();
  if not found then
    raise exception 'movement not found' using errcode = 'P0002';
  end if;
  v_balance := private.lock_goal(v_move.goal_id, true);
  -- Relê com a caixinha travada: outra aba pode ter mudado o valor.
  select * into v_move from public.savings_movements where id = p_id;
  if not found then
    raise exception 'movement not found' using errcode = 'P0002';
  end if;
  v_balance := v_balance
    + (case v_move.kind when 'deposit' then 1 else -1 end) * (p_amount_cents - v_move.amount_cents);
  if v_balance < 0 then
    raise exception 'goal_negative';
  end if;
  update public.savings_movements set amount_cents = p_amount_cents where id = p_id;
end;
$$;

CREATE FUNCTION public.update_recurring_item(p_item uuid, p_name text, p_category_id uuid, p_due_day smallint, p_month date DEFAULT NULL::date, p_amount_cents bigint DEFAULT NULL::bigint, p_scope text DEFAULT NULL::text) RETURNS void
    LANGUAGE plpgsql
    SET search_path TO ''
    AS $$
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
end;
$$;

CREATE TABLE ops.heartbeat (
    id integer NOT NULL,
    pinged_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT heartbeat_id_check CHECK ((id = 1))
);

CREATE TABLE private.push_outbox (
    user_id uuid NOT NULL,
    key text NOT NULL,
    alert jsonb NOT NULL,
    queued_at timestamp with time zone DEFAULT now() NOT NULL,
    sent_at timestamp with time zone
);

CREATE TABLE private.push_subscriptions (
    endpoint text NOT NULL,
    user_id uuid NOT NULL,
    p256dh text NOT NULL,
    auth text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT push_subscriptions_auth_check CHECK ((auth ~ '^[A-Za-z0-9_-]{22}$'::text)),
    CONSTRAINT push_subscriptions_endpoint_check CHECK (((char_length(endpoint) <= 1000) AND (endpoint ~ '^https://(fcm\.googleapis\.com|web\.push\.apple\.com|updates\.push\.services\.mozilla\.com|[a-z0-9-]+\.notify\.windows\.com)/'::text))),
    CONSTRAINT push_subscriptions_p256dh_check CHECK ((p256dh ~ '^[A-Za-z0-9_-]{87}$'::text))
);

CREATE TABLE public.budgets (
    user_id uuid DEFAULT private.uid() NOT NULL,
    category_id uuid NOT NULL,
    month date NOT NULL,
    amount_cents bigint NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT budgets_amount_cents_check CHECK (((amount_cents >= 0) AND (amount_cents <= 1000000000))),
    CONSTRAINT budgets_month_check CHECK ((EXTRACT(day FROM month) = (1)::numeric))
);

CREATE TABLE public.categories (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid DEFAULT private.uid() NOT NULL,
    name text NOT NULL,
    sort_order integer NOT NULL,
    archived_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    color text NOT NULL,
    icon text NOT NULL,
    CONSTRAINT categories_color_check CHECK ((color = ANY (ARRAY['green'::text, 'teal'::text, 'blue'::text, 'indigo'::text, 'purple'::text, 'pink'::text, 'red'::text, 'orange'::text, 'yellow'::text, 'brown'::text, 'gray'::text]))),
    CONSTRAINT categories_icon_check CHECK ((icon ~ '^[a-z-]{1,24}$'::text)),
    CONSTRAINT categories_name_check CHECK (((char_length(btrim(name)) >= 1) AND (char_length(btrim(name)) <= 40)))
);

CREATE TABLE public.closing_adjustments (
    user_id uuid DEFAULT private.uid() NOT NULL,
    month date NOT NULL,
    category_id uuid NOT NULL,
    informed_total_cents bigint NOT NULL,
    launched_at_closing_cents bigint NOT NULL,
    CONSTRAINT closing_adjustments_informed_total_cents_check CHECK (((informed_total_cents >= 0) AND (informed_total_cents <= 1000000000)))
);

CREATE VIEW public.goal_balances AS
SELECT
    NULL::uuid AS id,
    NULL::text AS name,
    NULL::bigint AS target_cents,
    NULL::date AS deadline_month,
    NULL::timestamp with time zone AS archived_at,
    NULL::timestamp with time zone AS created_at,
    NULL::bigint AS balance_cents,
    NULL::integer AS movement_count,
    NULL::bigint AS monthly_cents,
    NULL::boolean AS saved_this_month;

CREATE TABLE public.month_closings (
    user_id uuid DEFAULT private.uid() NOT NULL,
    month date NOT NULL,
    status text NOT NULL,
    closed_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT month_closings_month_check CHECK ((EXTRACT(day FROM month) = (1)::numeric)),
    CONSTRAINT month_closings_status_check CHECK ((status = ANY (ARRAY['closed'::text, 'reopened'::text])))
);

CREATE TABLE public.notification_reads (
    user_id uuid DEFAULT private.uid() NOT NULL,
    key text NOT NULL,
    read_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT notification_reads_key_check CHECK (((char_length(key) >= 1) AND (char_length(key) <= 120)))
);

CREATE TABLE public.profiles (
    user_id uuid NOT NULL,
    display_name text,
    theme text DEFAULT 'light'::text NOT NULL,
    onboarding_done boolean DEFAULT false NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    language text,
    currency text DEFAULT 'BRL'::text NOT NULL,
    news_seen text,
    CONSTRAINT profiles_currency_check CHECK ((currency = ANY (ARRAY['BRL'::text, 'USD'::text, 'EUR'::text, 'GBP'::text]))),
    CONSTRAINT profiles_display_name_check CHECK ((char_length(display_name) <= 60)),
    CONSTRAINT profiles_language_check CHECK ((language = ANY (ARRAY['pt'::text, 'en'::text]))),
    CONSTRAINT profiles_news_seen_check CHECK ((char_length(news_seen) <= 40)),
    CONSTRAINT profiles_theme_check CHECK ((theme = ANY (ARRAY['light'::text, 'dark'::text])))
);

CREATE TABLE public.recurring_amounts (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid DEFAULT private.uid() NOT NULL,
    item_id uuid NOT NULL,
    effective_month date NOT NULL,
    amount_cents bigint NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT recurring_amounts_amount_cents_check CHECK (((amount_cents >= 1) AND (amount_cents <= 1000000000))),
    CONSTRAINT recurring_amounts_effective_month_check CHECK ((EXTRACT(day FROM effective_month) = (1)::numeric))
);

CREATE TABLE public.recurring_items (
    id uuid NOT NULL,
    user_id uuid DEFAULT private.uid() NOT NULL,
    kind text NOT NULL,
    schedule text NOT NULL,
    name text NOT NULL,
    category_id uuid,
    due_day smallint,
    start_month date NOT NULL,
    end_month date,
    installments_total smallint,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT recurring_items_check CHECK (((EXTRACT(day FROM end_month) = (1)::numeric) AND (end_month >= start_month))),
    CONSTRAINT recurring_items_check1 CHECK (((schedule <> 'installment'::text) OR ((kind = 'expense'::text) AND (installments_total IS NOT NULL) AND (end_month IS NOT NULL) AND (end_month <= ((start_month + make_interval(months => (installments_total - 1))))::date)))),
    CONSTRAINT recurring_items_check2 CHECK (((schedule = 'installment'::text) = (installments_total IS NOT NULL))),
    CONSTRAINT recurring_items_check3 CHECK (((kind = 'expense'::text) = (category_id IS NOT NULL))),
    CONSTRAINT recurring_items_check4 CHECK (((schedule <> 'fixed_term'::text) OR (end_month IS NOT NULL))),
    CONSTRAINT recurring_items_due_day_check CHECK (((due_day >= 1) AND (due_day <= 31))),
    CONSTRAINT recurring_items_installments_total_check CHECK (((installments_total >= 2) AND (installments_total <= 120))),
    CONSTRAINT recurring_items_kind_check CHECK ((kind = ANY (ARRAY['expense'::text, 'income'::text]))),
    CONSTRAINT recurring_items_name_check CHECK (((char_length(btrim(name)) >= 1) AND (char_length(btrim(name)) <= 60))),
    CONSTRAINT recurring_items_schedule_check CHECK ((schedule = ANY (ARRAY['open_ended'::text, 'fixed_term'::text, 'installment'::text]))),
    CONSTRAINT recurring_items_start_month_check CHECK ((EXTRACT(day FROM start_month) = (1)::numeric))
);

CREATE TABLE public.recurring_overrides (
    user_id uuid DEFAULT private.uid() NOT NULL,
    item_id uuid NOT NULL,
    month date NOT NULL,
    amount_cents bigint NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT recurring_overrides_amount_cents_check CHECK (((amount_cents >= 0) AND (amount_cents <= 1000000000))),
    CONSTRAINT recurring_overrides_month_check CHECK ((EXTRACT(day FROM month) = (1)::numeric))
);

CREATE TABLE public.recurring_payments (
    user_id uuid DEFAULT private.uid() NOT NULL,
    item_id uuid NOT NULL,
    month date NOT NULL,
    paid_on date NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT recurring_payments_month_check CHECK ((EXTRACT(day FROM month) = (1)::numeric))
);

CREATE TABLE public.savings_goals (
    id uuid NOT NULL,
    user_id uuid DEFAULT private.uid() NOT NULL,
    name text NOT NULL,
    target_cents bigint NOT NULL,
    deadline_month date,
    archived_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT savings_goals_deadline_month_check CHECK ((EXTRACT(day FROM deadline_month) = (1)::numeric)),
    CONSTRAINT savings_goals_name_check CHECK (((length(btrim(name)) >= 1) AND (length(btrim(name)) <= 40))),
    CONSTRAINT savings_goals_target_cents_check CHECK (((target_cents >= 1) AND (target_cents <= 1000000000)))
);

CREATE TABLE public.savings_movements (
    id uuid NOT NULL,
    user_id uuid DEFAULT private.uid() NOT NULL,
    goal_id uuid NOT NULL,
    kind text NOT NULL,
    amount_cents bigint NOT NULL,
    occurred_on date NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT savings_movements_amount_cents_check CHECK (((amount_cents >= 1) AND (amount_cents <= 1000000000))),
    CONSTRAINT savings_movements_kind_check CHECK ((kind = ANY (ARRAY['deposit'::text, 'withdrawal'::text])))
);

ALTER TABLE ONLY ops.heartbeat
    ADD CONSTRAINT heartbeat_pkey PRIMARY KEY (id);

ALTER TABLE ONLY private.push_outbox
    ADD CONSTRAINT push_outbox_pkey PRIMARY KEY (user_id, key);

ALTER TABLE ONLY private.push_subscriptions
    ADD CONSTRAINT push_subscriptions_pkey PRIMARY KEY (endpoint);

ALTER TABLE ONLY public.budgets
    ADD CONSTRAINT budgets_pkey PRIMARY KEY (user_id, category_id, month);

ALTER TABLE ONLY public.categories
    ADD CONSTRAINT categories_id_user_id_key UNIQUE (id, user_id);

ALTER TABLE ONLY public.categories
    ADD CONSTRAINT categories_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.closing_adjustments
    ADD CONSTRAINT closing_adjustments_pkey PRIMARY KEY (user_id, month, category_id);

ALTER TABLE ONLY public.month_closings
    ADD CONSTRAINT month_closings_pkey PRIMARY KEY (user_id, month);

ALTER TABLE ONLY public.notification_reads
    ADD CONSTRAINT notification_reads_pkey PRIMARY KEY (user_id, key);

ALTER TABLE ONLY public.profiles
    ADD CONSTRAINT profiles_pkey PRIMARY KEY (user_id);

ALTER TABLE ONLY public.recurring_amounts
    ADD CONSTRAINT recurring_amounts_item_id_effective_month_key UNIQUE (item_id, effective_month);

ALTER TABLE ONLY public.recurring_amounts
    ADD CONSTRAINT recurring_amounts_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.recurring_items
    ADD CONSTRAINT recurring_items_id_user_id_key UNIQUE (id, user_id);

ALTER TABLE ONLY public.recurring_items
    ADD CONSTRAINT recurring_items_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.recurring_overrides
    ADD CONSTRAINT recurring_overrides_pkey PRIMARY KEY (item_id, month);

ALTER TABLE ONLY public.recurring_payments
    ADD CONSTRAINT recurring_payments_pkey PRIMARY KEY (item_id, month);

ALTER TABLE ONLY public.savings_goals
    ADD CONSTRAINT savings_goals_id_user_id_key UNIQUE (id, user_id);

ALTER TABLE ONLY public.savings_goals
    ADD CONSTRAINT savings_goals_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.savings_movements
    ADD CONSTRAINT savings_movements_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.transactions
    ADD CONSTRAINT transactions_pkey PRIMARY KEY (id);

CREATE INDEX push_outbox_waiting ON private.push_outbox USING btree (queued_at) WHERE (sent_at IS NULL);

CREATE INDEX push_subscriptions_user ON private.push_subscriptions USING btree (user_id);

CREATE INDEX budgets_user_month_idx ON public.budgets USING btree (user_id, month);

CREATE UNIQUE INDEX categories_active_name_key ON public.categories USING btree (user_id, lower(name)) WHERE (archived_at IS NULL);

CREATE INDEX closing_adjustments_category_idx ON public.closing_adjustments USING btree (category_id);

CREATE INDEX recurring_amounts_user_idx ON public.recurring_amounts USING btree (user_id, item_id, effective_month);

CREATE INDEX recurring_items_user_idx ON public.recurring_items USING btree (user_id, start_month);

CREATE INDEX recurring_overrides_user_idx ON public.recurring_overrides USING btree (user_id, item_id, month);

CREATE INDEX recurring_payments_user_idx ON public.recurring_payments USING btree (user_id, item_id, month);

CREATE INDEX savings_goals_user_idx ON public.savings_goals USING btree (user_id);

CREATE INDEX savings_movements_goal_idx ON public.savings_movements USING btree (goal_id);

CREATE INDEX savings_movements_user_date_idx ON public.savings_movements USING btree (user_id, occurred_on);

CREATE INDEX transactions_import_idx ON public.transactions USING btree (user_id, import_id) WHERE (import_id IS NOT NULL);

CREATE INDEX transactions_user_category_idx ON public.transactions USING btree (user_id, category_id, occurred_on);

CREATE INDEX transactions_user_date_idx ON public.transactions USING btree (user_id, occurred_on DESC, id);

CREATE OR REPLACE VIEW public.goal_balances WITH (security_invoker='true') AS
 WITH b AS (
         SELECT g.id,
            g.name,
            g.target_cents,
            g.deadline_month,
            g.archived_at,
            g.created_at,
            (COALESCE(sum(s.signed), (0)::numeric))::bigint AS balance_cents,
            (count(m.id))::integer AS movement_count,
            (COALESCE(sum(s.signed) FILTER (WHERE (date_trunc('month'::text, (m.occurred_on)::timestamp with time zone) = date_trunc('month'::text, (public.today_sp())::timestamp with time zone))), (0)::numeric) > (0)::numeric) AS saved_this_month
           FROM ((public.savings_goals g
             LEFT JOIN public.savings_movements m ON ((m.goal_id = g.id)))
             LEFT JOIN LATERAL ( SELECT
                        CASE m.kind
                            WHEN 'deposit'::text THEN m.amount_cents
                            ELSE (- m.amount_cents)
                        END AS signed) s ON (true))
          GROUP BY g.id
        ), months AS (
         SELECT b.id,
            b.name,
            b.target_cents,
            b.deadline_month,
            b.archived_at,
            b.created_at,
            b.balance_cents,
            b.movement_count,
            b.saved_this_month,
            ((((EXTRACT(year FROM age((b.deadline_month)::timestamp with time zone, ((date_trunc('month'::text, (public.today_sp())::timestamp with time zone))::date)::timestamp with time zone)) * (12)::numeric) + EXTRACT(month FROM age((b.deadline_month)::timestamp with time zone, ((date_trunc('month'::text, (public.today_sp())::timestamp with time zone))::date)::timestamp with time zone))) + (
                CASE
                    WHEN b.saved_this_month THEN 0
                    ELSE 1
                END)::numeric))::integer AS months_left
           FROM b
        )
 SELECT id,
    name,
    target_cents,
    deadline_month,
    archived_at,
    created_at,
    balance_cents,
    movement_count,
        CASE
            WHEN ((deadline_month IS NULL) OR (archived_at IS NOT NULL) OR (balance_cents >= target_cents)) THEN NULL::bigint
            WHEN (months_left < 1) THEN (target_cents - balance_cents)
            ELSE ((((target_cents - balance_cents) + months_left) - 1) / months_left)
        END AS monthly_cents,
    saved_this_month
   FROM months;

CREATE TRIGGER budgets_account_limit AFTER INSERT ON public.budgets REFERENCING NEW TABLE AS new_rows FOR EACH STATEMENT EXECUTE FUNCTION private.enforce_account_limit('20000');

CREATE TRIGGER budgets_demo_limits BEFORE INSERT ON public.budgets FOR EACH ROW EXECUTE FUNCTION public.enforce_demo_limits();

CREATE TRIGGER budgets_set_updated_at BEFORE UPDATE ON public.budgets FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER categories_account_limit AFTER INSERT ON public.categories REFERENCING NEW TABLE AS new_rows FOR EACH STATEMENT EXECUTE FUNCTION private.enforce_account_limit('300');

CREATE TRIGGER categories_demo_limits BEFORE INSERT ON public.categories FOR EACH ROW EXECUTE FUNCTION public.enforce_demo_limits();

CREATE TRIGGER categories_look BEFORE INSERT OR UPDATE ON public.categories FOR EACH ROW EXECUTE FUNCTION private.category_look();

CREATE TRIGGER categories_set_updated_at BEFORE UPDATE ON public.categories FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER closing_adjustments_account_limit AFTER INSERT ON public.closing_adjustments REFERENCING NEW TABLE AS new_rows FOR EACH STATEMENT EXECUTE FUNCTION private.enforce_account_limit('20000');

CREATE TRIGGER profiles_set_updated_at BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER recurring_amounts_account_limit AFTER INSERT ON public.recurring_amounts REFERENCING NEW TABLE AS new_rows FOR EACH STATEMENT EXECUTE FUNCTION private.enforce_account_limit('20000');

CREATE TRIGGER recurring_amounts_demo_limits BEFORE INSERT ON public.recurring_amounts FOR EACH ROW EXECUTE FUNCTION public.enforce_demo_limits();

CREATE TRIGGER recurring_amounts_set_updated_at BEFORE UPDATE ON public.recurring_amounts FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER recurring_items_account_limit AFTER INSERT ON public.recurring_items REFERENCING NEW TABLE AS new_rows FOR EACH STATEMENT EXECUTE FUNCTION private.enforce_account_limit('1000');

CREATE TRIGGER recurring_items_demo_limits BEFORE INSERT ON public.recurring_items FOR EACH ROW EXECUTE FUNCTION public.enforce_demo_limits();

CREATE TRIGGER recurring_items_set_updated_at BEFORE UPDATE ON public.recurring_items FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER recurring_overrides_account_limit AFTER INSERT ON public.recurring_overrides REFERENCING NEW TABLE AS new_rows FOR EACH STATEMENT EXECUTE FUNCTION private.enforce_account_limit('20000');

CREATE TRIGGER recurring_overrides_demo_limits BEFORE INSERT ON public.recurring_overrides FOR EACH ROW EXECUTE FUNCTION public.enforce_demo_limits();

CREATE TRIGGER recurring_overrides_set_updated_at BEFORE UPDATE ON public.recurring_overrides FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER recurring_payments_account_limit AFTER INSERT ON public.recurring_payments REFERENCING NEW TABLE AS new_rows FOR EACH STATEMENT EXECUTE FUNCTION private.enforce_account_limit('20000');

CREATE TRIGGER recurring_payments_demo_limits BEFORE INSERT ON public.recurring_payments FOR EACH ROW EXECUTE FUNCTION public.enforce_demo_limits();

CREATE TRIGGER recurring_payments_set_updated_at BEFORE UPDATE ON public.recurring_payments FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER savings_goals_account_limit AFTER INSERT ON public.savings_goals REFERENCING NEW TABLE AS new_rows FOR EACH STATEMENT EXECUTE FUNCTION private.enforce_account_limit('200');

CREATE TRIGGER savings_goals_demo_limits BEFORE INSERT ON public.savings_goals FOR EACH ROW EXECUTE FUNCTION public.enforce_demo_limits();

CREATE TRIGGER savings_goals_set_updated_at BEFORE UPDATE ON public.savings_goals FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER savings_movements_account_limit AFTER INSERT ON public.savings_movements REFERENCING NEW TABLE AS new_rows FOR EACH STATEMENT EXECUTE FUNCTION private.enforce_account_limit('20000');

CREATE TRIGGER savings_movements_demo_limits BEFORE INSERT ON public.savings_movements FOR EACH ROW EXECUTE FUNCTION public.enforce_demo_limits();

CREATE TRIGGER transactions_account_limit AFTER INSERT ON public.transactions REFERENCING NEW TABLE AS new_rows FOR EACH STATEMENT EXECUTE FUNCTION private.enforce_account_limit('50000');

CREATE TRIGGER transactions_demo_limits BEFORE INSERT ON public.transactions FOR EACH ROW EXECUTE FUNCTION public.enforce_demo_limits();

CREATE TRIGGER transactions_set_updated_at BEFORE UPDATE ON public.transactions FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE ONLY private.push_outbox
    ADD CONSTRAINT push_outbox_user_id_fkey FOREIGN KEY (user_id) REFERENCES neon_auth."user"(id) ON DELETE CASCADE;

ALTER TABLE ONLY private.push_subscriptions
    ADD CONSTRAINT push_subscriptions_user_id_fkey FOREIGN KEY (user_id) REFERENCES neon_auth."user"(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.budgets
    ADD CONSTRAINT budgets_category_id_user_id_fkey FOREIGN KEY (category_id, user_id) REFERENCES public.categories(id, user_id);

ALTER TABLE ONLY public.budgets
    ADD CONSTRAINT budgets_user_id_fkey FOREIGN KEY (user_id) REFERENCES neon_auth."user"(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.categories
    ADD CONSTRAINT categories_user_id_fkey FOREIGN KEY (user_id) REFERENCES neon_auth."user"(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.closing_adjustments
    ADD CONSTRAINT closing_adjustments_category_id_user_id_fkey FOREIGN KEY (category_id, user_id) REFERENCES public.categories(id, user_id);

ALTER TABLE ONLY public.closing_adjustments
    ADD CONSTRAINT closing_adjustments_user_id_fkey FOREIGN KEY (user_id) REFERENCES neon_auth."user"(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.closing_adjustments
    ADD CONSTRAINT closing_adjustments_user_id_month_fkey FOREIGN KEY (user_id, month) REFERENCES public.month_closings(user_id, month) ON DELETE CASCADE;

ALTER TABLE ONLY public.month_closings
    ADD CONSTRAINT month_closings_user_id_fkey FOREIGN KEY (user_id) REFERENCES neon_auth."user"(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.notification_reads
    ADD CONSTRAINT notification_reads_user_id_fkey FOREIGN KEY (user_id) REFERENCES neon_auth."user"(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.profiles
    ADD CONSTRAINT profiles_user_id_fkey FOREIGN KEY (user_id) REFERENCES neon_auth."user"(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.recurring_amounts
    ADD CONSTRAINT recurring_amounts_item_id_user_id_fkey FOREIGN KEY (item_id, user_id) REFERENCES public.recurring_items(id, user_id) ON DELETE CASCADE;

ALTER TABLE ONLY public.recurring_items
    ADD CONSTRAINT recurring_items_category_id_user_id_fkey FOREIGN KEY (category_id, user_id) REFERENCES public.categories(id, user_id);

ALTER TABLE ONLY public.recurring_items
    ADD CONSTRAINT recurring_items_user_id_fkey FOREIGN KEY (user_id) REFERENCES neon_auth."user"(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.recurring_overrides
    ADD CONSTRAINT recurring_overrides_item_id_user_id_fkey FOREIGN KEY (item_id, user_id) REFERENCES public.recurring_items(id, user_id) ON DELETE CASCADE;

ALTER TABLE ONLY public.recurring_payments
    ADD CONSTRAINT recurring_payments_item_id_user_id_fkey FOREIGN KEY (item_id, user_id) REFERENCES public.recurring_items(id, user_id) ON DELETE CASCADE;

ALTER TABLE ONLY public.savings_goals
    ADD CONSTRAINT savings_goals_user_id_fkey FOREIGN KEY (user_id) REFERENCES neon_auth."user"(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.savings_movements
    ADD CONSTRAINT savings_movements_goal_id_user_id_fkey FOREIGN KEY (goal_id, user_id) REFERENCES public.savings_goals(id, user_id);

ALTER TABLE ONLY public.savings_movements
    ADD CONSTRAINT savings_movements_user_id_fkey FOREIGN KEY (user_id) REFERENCES neon_auth."user"(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.transactions
    ADD CONSTRAINT transactions_category_id_user_id_fkey FOREIGN KEY (category_id, user_id) REFERENCES public.categories(id, user_id);

ALTER TABLE ONLY public.transactions
    ADD CONSTRAINT transactions_user_id_fkey FOREIGN KEY (user_id) REFERENCES neon_auth."user"(id) ON DELETE CASCADE;

ALTER TABLE private.push_outbox ENABLE ROW LEVEL SECURITY;

ALTER TABLE private.push_subscriptions ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.budgets ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.closing_adjustments ENABLE ROW LEVEL SECURITY;

CREATE POLICY insert_current ON public.notification_reads FOR INSERT TO authenticated WITH CHECK (((user_id = ( SELECT private.uid() AS uid)) AND (key IN ( SELECT n.key
   FROM public.notifications() n(key, kind, ref_id, month, name, amount_cents, due_on)))));

ALTER TABLE public.month_closings ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.notification_reads ENABLE ROW LEVEL SECURITY;

CREATE POLICY own_rows ON public.budgets TO authenticated USING ((user_id = ( SELECT private.uid() AS uid))) WITH CHECK ((user_id = ( SELECT private.uid() AS uid)));

CREATE POLICY own_rows ON public.categories TO authenticated USING ((user_id = ( SELECT private.uid() AS uid))) WITH CHECK ((user_id = ( SELECT private.uid() AS uid)));

CREATE POLICY own_rows ON public.closing_adjustments TO authenticated USING ((user_id = ( SELECT private.uid() AS uid))) WITH CHECK ((user_id = ( SELECT private.uid() AS uid)));

CREATE POLICY own_rows ON public.month_closings TO authenticated USING ((user_id = ( SELECT private.uid() AS uid))) WITH CHECK ((user_id = ( SELECT private.uid() AS uid)));

CREATE POLICY own_rows ON public.notification_reads FOR SELECT TO authenticated USING ((user_id = ( SELECT private.uid() AS uid)));

CREATE POLICY own_rows ON public.profiles TO authenticated USING ((user_id = ( SELECT private.uid() AS uid))) WITH CHECK ((user_id = ( SELECT private.uid() AS uid)));

CREATE POLICY own_rows ON public.recurring_amounts TO authenticated USING ((user_id = ( SELECT private.uid() AS uid))) WITH CHECK ((user_id = ( SELECT private.uid() AS uid)));

CREATE POLICY own_rows ON public.recurring_items TO authenticated USING ((user_id = ( SELECT private.uid() AS uid))) WITH CHECK ((user_id = ( SELECT private.uid() AS uid)));

CREATE POLICY own_rows ON public.recurring_overrides TO authenticated USING ((user_id = ( SELECT private.uid() AS uid))) WITH CHECK ((user_id = ( SELECT private.uid() AS uid)));

CREATE POLICY own_rows ON public.recurring_payments TO authenticated USING ((user_id = ( SELECT private.uid() AS uid))) WITH CHECK ((user_id = ( SELECT private.uid() AS uid)));

CREATE POLICY own_rows ON public.savings_goals TO authenticated USING ((user_id = ( SELECT private.uid() AS uid))) WITH CHECK ((user_id = ( SELECT private.uid() AS uid)));

CREATE POLICY own_rows ON public.savings_movements TO authenticated USING ((user_id = ( SELECT private.uid() AS uid))) WITH CHECK ((user_id = ( SELECT private.uid() AS uid)));

CREATE POLICY own_rows ON public.transactions TO authenticated USING ((user_id = ( SELECT private.uid() AS uid))) WITH CHECK ((user_id = ( SELECT private.uid() AS uid)));

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.recurring_amounts ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.recurring_items ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.recurring_overrides ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.recurring_payments ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.savings_goals ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.savings_movements ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.transactions ENABLE ROW LEVEL SECURITY;

GRANT USAGE ON SCHEMA private TO authenticated;

GRANT USAGE ON SCHEMA public TO authenticated;

REVOKE ALL ON FUNCTION private.add_movement(p_id uuid, p_goal uuid, p_kind text, p_amount_cents bigint, p_on date) FROM PUBLIC;

REVOKE ALL ON FUNCTION private.category_look() FROM PUBLIC;

REVOKE ALL ON FUNCTION private.check_push_secret(p_secret text) FROM PUBLIC;

REVOKE ALL ON FUNCTION private.default_names() FROM PUBLIC;

REVOKE ALL ON FUNCTION private.enforce_account_limit() FROM PUBLIC;

REVOKE ALL ON FUNCTION private.lock_goal(p_goal uuid, p_open boolean) FROM PUBLIC;

REVOKE ALL ON FUNCTION private.restored_id(p_user uuid, p_id uuid) FROM PUBLIC;

REVOKE ALL ON FUNCTION private.seed_demo_data_at(p_today date) FROM PUBLIC;
GRANT ALL ON FUNCTION private.seed_demo_data_at(p_today date) TO authenticated;

REVOKE ALL ON FUNCTION private.seed_demo_goals_at(p_today date) FROM PUBLIC;
GRANT ALL ON FUNCTION private.seed_demo_goals_at(p_today date) TO authenticated;

REVOKE ALL ON FUNCTION private.translate_defaults(p_language text) FROM PUBLIC;
GRANT ALL ON FUNCTION private.translate_defaults(p_language text) TO authenticated;

REVOKE ALL ON FUNCTION public.budget_status(p_month date) FROM PUBLIC;
GRANT ALL ON FUNCTION public.budget_status(p_month date) TO authenticated;

REVOKE ALL ON FUNCTION public.close_goal(p_goal uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION public.close_goal(p_goal uuid) TO authenticated;

REVOKE ALL ON FUNCTION public.close_month(p_month date, p_adjustments jsonb) FROM PUBLIC;
GRANT ALL ON FUNCTION public.close_month(p_month date, p_adjustments jsonb) TO authenticated;

REVOKE ALL ON FUNCTION public.copy_budget(p_from date, p_to date) FROM PUBLIC;
GRANT ALL ON FUNCTION public.copy_budget(p_from date, p_to date) TO authenticated;

REVOKE ALL ON FUNCTION public.create_recurring_item(p_id uuid, p_kind text, p_schedule text, p_name text, p_start_month date, p_amount_cents bigint, p_category_id uuid, p_due_day smallint, p_end_month date, p_installments_total smallint) FROM PUBLIC;
GRANT ALL ON FUNCTION public.create_recurring_item(p_id uuid, p_kind text, p_schedule text, p_name text, p_start_month date, p_amount_cents bigint, p_category_id uuid, p_due_day smallint, p_end_month date, p_installments_total smallint) TO authenticated;

REVOKE ALL ON FUNCTION public.delete_goal_movement(p_id uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION public.delete_goal_movement(p_id uuid) TO authenticated;

REVOKE ALL ON FUNCTION public.drop_pushes(p_secret text, p_endpoints text[]) FROM PUBLIC;
GRANT ALL ON FUNCTION public.drop_pushes(p_secret text, p_endpoints text[]) TO anonymous;

REVOKE ALL ON FUNCTION public.end_recurring_item(p_item uuid, p_last_month date) FROM PUBLIC;
GRANT ALL ON FUNCTION public.end_recurring_item(p_item uuid, p_last_month date) TO authenticated;

REVOKE ALL ON FUNCTION public.enforce_demo_limits() FROM PUBLIC;

REVOKE ALL ON FUNCTION public.forecast(p_months integer, p_today date) FROM PUBLIC;
GRANT ALL ON FUNCTION public.forecast(p_months integer, p_today date) TO authenticated;

REVOKE ALL ON FUNCTION public.goal_deposit(p_id uuid, p_goal uuid, p_amount_cents bigint, p_on date) FROM PUBLIC;
GRANT ALL ON FUNCTION public.goal_deposit(p_id uuid, p_goal uuid, p_amount_cents bigint, p_on date) TO authenticated;

REVOKE ALL ON FUNCTION public.goal_withdraw(p_id uuid, p_goal uuid, p_amount_cents bigint, p_on date) FROM PUBLIC;
GRANT ALL ON FUNCTION public.goal_withdraw(p_id uuid, p_goal uuid, p_amount_cents bigint, p_on date) TO authenticated;

REVOKE ALL ON FUNCTION public.keepalive() FROM PUBLIC;
GRANT ALL ON FUNCTION public.keepalive() TO anonymous;

GRANT SELECT,DELETE ON TABLE public.transactions TO authenticated;

GRANT INSERT(id) ON TABLE public.transactions TO authenticated;

GRANT INSERT(kind),UPDATE(kind) ON TABLE public.transactions TO authenticated;

GRANT INSERT(amount_cents),UPDATE(amount_cents) ON TABLE public.transactions TO authenticated;

GRANT INSERT(category_id),UPDATE(category_id) ON TABLE public.transactions TO authenticated;

GRANT INSERT(occurred_on),UPDATE(occurred_on) ON TABLE public.transactions TO authenticated;

GRANT INSERT(description),UPDATE(description) ON TABLE public.transactions TO authenticated;

GRANT INSERT(import_id) ON TABLE public.transactions TO authenticated;

REVOKE ALL ON FUNCTION public.list_transactions(p_from date, p_to date, p_kind text, p_category_id uuid, p_search text, p_sort text, p_after_date date, p_after_amount bigint, p_after_id uuid, p_limit integer) FROM PUBLIC;
GRANT ALL ON FUNCTION public.list_transactions(p_from date, p_to date, p_kind text, p_category_id uuid, p_search text, p_sort text, p_after_date date, p_after_amount bigint, p_after_id uuid, p_limit integer) TO authenticated;

REVOKE ALL ON FUNCTION public.mark_notifications_read(p_keys text[]) FROM PUBLIC;
GRANT ALL ON FUNCTION public.mark_notifications_read(p_keys text[]) TO authenticated;

REVOKE ALL ON FUNCTION public.mark_paid(p_item uuid, p_month date, p_paid_on date, p_amount_cents bigint) FROM PUBLIC;
GRANT ALL ON FUNCTION public.mark_paid(p_item uuid, p_month date, p_paid_on date, p_amount_cents bigint) TO authenticated;

REVOKE ALL ON FUNCTION public.month_history(p_to date) FROM PUBLIC;
GRANT ALL ON FUNCTION public.month_history(p_to date) TO authenticated;

REVOKE ALL ON FUNCTION public.month_spending(p_month date) FROM PUBLIC;
GRANT ALL ON FUNCTION public.month_spending(p_month date) TO authenticated;

REVOKE ALL ON FUNCTION public.month_summary(p_month date) FROM PUBLIC;
GRANT ALL ON FUNCTION public.month_summary(p_month date) TO authenticated;

REVOKE ALL ON FUNCTION public.notifications(p_today date) FROM PUBLIC;
GRANT ALL ON FUNCTION public.notifications(p_today date) TO authenticated;

REVOKE ALL ON FUNCTION public.recurring_commitments(p_month date, p_to date) FROM PUBLIC;
GRANT ALL ON FUNCTION public.recurring_commitments(p_month date, p_to date) TO authenticated;

REVOKE ALL ON FUNCTION public.recurring_month_amount(p_item uuid, p_month date) FROM PUBLIC;
GRANT ALL ON FUNCTION public.recurring_month_amount(p_item uuid, p_month date) TO authenticated;

REVOKE ALL ON FUNCTION public.recurring_status(p_month date, p_today date) FROM PUBLIC;
GRANT ALL ON FUNCTION public.recurring_status(p_month date, p_today date) TO authenticated;

REVOKE ALL ON FUNCTION public.remove_push_subscription(p_endpoint text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.remove_push_subscription(p_endpoint text) TO authenticated;

REVOKE ALL ON FUNCTION public.reopen_month(p_month date) FROM PUBLIC;
GRANT ALL ON FUNCTION public.reopen_month(p_month date) TO authenticated;

REVOKE ALL ON FUNCTION public.reorder_categories(p_ids uuid[]) FROM PUBLIC;
GRANT ALL ON FUNCTION public.reorder_categories(p_ids uuid[]) TO authenticated;

REVOKE ALL ON FUNCTION public.restore_backup(p_data jsonb) FROM PUBLIC;
GRANT ALL ON FUNCTION public.restore_backup(p_data jsonb) TO authenticated;

REVOKE ALL ON FUNCTION public.save_push_subscription(p_endpoint text, p_p256dh text, p_auth text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.save_push_subscription(p_endpoint text, p_p256dh text, p_auth text) TO authenticated;

REVOKE ALL ON FUNCTION public.seed_default_categories(p_user uuid, p_language text) FROM PUBLIC;

REVOKE ALL ON FUNCTION public.seed_demo_data() FROM PUBLIC;
GRANT ALL ON FUNCTION public.seed_demo_data() TO authenticated;

REVOKE ALL ON FUNCTION public.set_budget(p_category_id uuid, p_month date, p_amount_cents bigint) FROM PUBLIC;
GRANT ALL ON FUNCTION public.set_budget(p_category_id uuid, p_month date, p_amount_cents bigint) TO authenticated;

REVOKE ALL ON FUNCTION public.set_language(p_language text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.set_language(p_language text) TO authenticated;

REVOKE ALL ON FUNCTION public.set_recurring_amount(p_item uuid, p_month date, p_amount_cents bigint, p_scope text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.set_recurring_amount(p_item uuid, p_month date, p_amount_cents bigint, p_scope text) TO authenticated;

GRANT ALL ON FUNCTION public.set_updated_at() TO anonymous;
GRANT ALL ON FUNCTION public.set_updated_at() TO authenticated;

REVOKE ALL ON FUNCTION public.take_pushes(p_secret text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.take_pushes(p_secret text) TO anonymous;

REVOKE ALL ON FUNCTION public.today_sp(p_now timestamp with time zone) FROM PUBLIC;
GRANT ALL ON FUNCTION public.today_sp(p_now timestamp with time zone) TO authenticated;

REVOKE ALL ON FUNCTION public.update_goal_movement(p_id uuid, p_amount_cents bigint) FROM PUBLIC;
GRANT ALL ON FUNCTION public.update_goal_movement(p_id uuid, p_amount_cents bigint) TO authenticated;

REVOKE ALL ON FUNCTION public.update_recurring_item(p_item uuid, p_name text, p_category_id uuid, p_due_day smallint, p_month date, p_amount_cents bigint, p_scope text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.update_recurring_item(p_item uuid, p_name text, p_category_id uuid, p_due_day smallint, p_month date, p_amount_cents bigint, p_scope text) TO authenticated;

GRANT SELECT,DELETE ON TABLE public.budgets TO authenticated;

GRANT SELECT ON TABLE public.categories TO authenticated;

GRANT INSERT(id) ON TABLE public.categories TO authenticated;

GRANT INSERT(name),UPDATE(name) ON TABLE public.categories TO authenticated;

GRANT INSERT(sort_order),UPDATE(sort_order) ON TABLE public.categories TO authenticated;

GRANT UPDATE(archived_at) ON TABLE public.categories TO authenticated;

GRANT INSERT(color),UPDATE(color) ON TABLE public.categories TO authenticated;

GRANT INSERT(icon),UPDATE(icon) ON TABLE public.categories TO authenticated;

GRANT SELECT ON TABLE public.closing_adjustments TO authenticated;

GRANT SELECT ON TABLE public.goal_balances TO authenticated;

GRANT SELECT ON TABLE public.month_closings TO authenticated;

GRANT SELECT ON TABLE public.notification_reads TO authenticated;

GRANT INSERT(key) ON TABLE public.notification_reads TO authenticated;

GRANT SELECT ON TABLE public.profiles TO authenticated;

GRANT UPDATE(display_name) ON TABLE public.profiles TO authenticated;

GRANT UPDATE(theme) ON TABLE public.profiles TO authenticated;

GRANT UPDATE(onboarding_done) ON TABLE public.profiles TO authenticated;

GRANT UPDATE(currency) ON TABLE public.profiles TO authenticated;

GRANT UPDATE(news_seen) ON TABLE public.profiles TO authenticated;

GRANT SELECT ON TABLE public.recurring_amounts TO authenticated;

GRANT SELECT,DELETE ON TABLE public.recurring_items TO authenticated;

GRANT UPDATE(name) ON TABLE public.recurring_items TO authenticated;

GRANT UPDATE(category_id) ON TABLE public.recurring_items TO authenticated;

GRANT UPDATE(due_day) ON TABLE public.recurring_items TO authenticated;

GRANT SELECT ON TABLE public.recurring_overrides TO authenticated;

GRANT SELECT,DELETE ON TABLE public.recurring_payments TO authenticated;

GRANT SELECT,DELETE ON TABLE public.savings_goals TO authenticated;

GRANT INSERT(id) ON TABLE public.savings_goals TO authenticated;

GRANT INSERT(name),UPDATE(name) ON TABLE public.savings_goals TO authenticated;

GRANT INSERT(target_cents),UPDATE(target_cents) ON TABLE public.savings_goals TO authenticated;

GRANT INSERT(deadline_month),UPDATE(deadline_month) ON TABLE public.savings_goals TO authenticated;

GRANT SELECT ON TABLE public.savings_movements TO authenticated;

-- Perfil e categorias de uma conta nova. O Neon não aceita trigger na tabela de usuários:
-- o app chama ensure_profile logo depois de entrar.
create function private.create_profile(p_user uuid, p_language text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_language text := case when p_language in ('pt', 'en') then p_language end;
begin
  insert into public.profiles (user_id, display_name, language)
  select id, left(nullif(btrim(name), ''), 60), v_language from neon_auth."user" where id = p_user
  on conflict (user_id) do nothing;
  if found then
    perform public.seed_default_categories(p_user, coalesce(v_language, 'pt'));
  end if;
end;
$$;
revoke all on function private.create_profile(uuid, text) from public;

create function public.ensure_profile(p_language text default null) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if private.uid() is null then
    raise exception 'not signed in';
  end if;
  perform private.create_profile(private.uid(), p_language);
end;
$$;
revoke all on function public.ensure_profile(text) from public;
grant execute on function public.ensure_profile(text) to authenticated;

-- Conta só do Google não tem senha.
create function public.has_password() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from neon_auth.account
    where "userId" = private.uid() and "providerId" = 'credential' and password is not null
  )
$$;
revoke all on function public.has_password() from public;
grant execute on function public.has_password() to authenticated;

-- Excluir a conta pede a senha, quando ela existe: o app entra de novo com ela e o banco
-- confere se esse login acabou de acontecer.
create function public.delete_my_account() returns void
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := private.uid();
begin
  if uid is null then
    raise exception 'not signed in';
  end if;
  if public.has_password() and not exists (
    select 1 from neon_auth.session where "userId" = uid and "createdAt" > now() - interval '5 minutes'
  ) then
    raise exception 'reauth_required' using errcode = '28000';
  end if;
  delete from neon_auth."user" where id = uid;
end;
$$;
revoke all on function public.delete_my_account() from public;
grant execute on function public.delete_my_account() to authenticated;

-- Cada visitante ganha a própria conta. A senha é igual para todas e não protege nada:
-- o e-mail é aleatório, só o visitante o recebe, e a conta só tem dados fictícios.
create function public.create_demo_user(p_language text default 'pt')
returns table (email text, password text)
language plpgsql security definer set search_path = '' as $$
declare
  v_id uuid := gen_random_uuid();
  v_email text := 'demo-' || gen_random_uuid() || '@demo.invalid';
begin
  perform pg_advisory_xact_lock(hashtext('create_demo_user'));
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
revoke all on function public.create_demo_user(text) from public;
grant execute on function public.create_demo_user(text) to anonymous;

-- O Worker chama de hora em hora. Os dados vão junto pela cascata.
create function public.cleanup_demo_users(p_secret text) returns integer
language plpgsql security definer set search_path = '' as $$
declare
  v_count integer;
begin
  perform private.check_push_secret(p_secret);
  delete from neon_auth."user" u using private.demo_users d
  where d.user_id = u.id and d.created_at < now() - interval '24 hours';
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;
revoke all on function public.cleanup_demo_users(text) from public;
grant execute on function public.cleanup_demo_users(text) to anonymous;

-- Roda no papel `authenticated` (dono da função), com o RLS valendo, para a conta em private.uid().
create function private.my_alerts(p_today date) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(to_jsonb(n)), '[]') from public.notifications(p_today) n
  where n.kind in ('late', 'due', 'budget_80', 'budget_over')
$$;
revoke all on function private.my_alerts(date) from public;
grant create on schema private to authenticated;
alter function private.my_alerts(date) owner to authenticated;
revoke create on schema private from authenticated;
grant execute on function private.my_alerts(date) to current_user;

-- Separa os alertas de cada pessoa. O Worker chama antes de começar a enviar.
create function public.queue_pushes(p_secret text, p_today date default null) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid;
begin
  perform private.check_push_secret(p_secret);
  delete from private.push_outbox
  where (sent_at is null and queued_at < now() - interval '12 hours')
    or sent_at < now() - interval '1 year';
  for v_user in select distinct s.user_id from private.push_subscriptions s loop
    begin
      perform set_config('myfinance.uid', v_user::text, true);
      insert into private.push_outbox (user_id, key, alert)
      select v_user, a ->> 'key', a from jsonb_array_elements(private.my_alerts(p_today)) a
      on conflict do nothing;
    exception when others then
      -- O erro de uma conta não pode parar as outras.
      raise warning 'queue_pushes: %', sqlerrm;
    end;
  end loop;
  perform set_config('myfinance.uid', '', true);
end;
$$;
revoke all on function public.queue_pushes(text, date) from public;
grant execute on function public.queue_pushes(text, date) to anonymous;

insert into ops.heartbeat (id) values (1);
