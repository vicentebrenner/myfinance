-- Caixinhas (seção 7.7 da especificação). Movimentações só por função, com trava da caixinha e saldo nunca negativo.

create table public.savings_goals (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null check (length(btrim(name)) between 1 and 40),
  target_cents bigint not null check (target_cents between 1 and 1000000000),
  deadline_month date check (extract(day from deadline_month) = 1),
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id)
);

create table public.savings_movements (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  goal_id uuid not null,
  kind text not null check (kind in ('deposit', 'withdrawal')),
  amount_cents bigint not null check (amount_cents between 1 and 1000000000),
  occurred_on date not null,
  created_at timestamptz not null default now(),
  -- Sem cascade: caixinha com movimentação não se apaga (mudaria a sobra dos meses passados).
  foreign key (goal_id, user_id) references public.savings_goals (id, user_id)
);

create index savings_goals_user_idx on public.savings_goals (user_id);
create index savings_movements_goal_idx on public.savings_movements (goal_id);
create index savings_movements_user_date_idx on public.savings_movements (user_id, occurred_on);

create trigger savings_goals_set_updated_at before update on public.savings_goals
  for each row execute function public.set_updated_at();

alter table public.savings_goals enable row level security;
alter table public.savings_movements enable row level security;

create policy own_rows on public.savings_goals for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy own_rows on public.savings_movements for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

revoke all on public.savings_goals, public.savings_movements from anon, authenticated;
grant select, delete on public.savings_goals to authenticated;
grant insert (id, name, target_cents, deadline_month) on public.savings_goals to authenticated;
grant update (name, target_cents, deadline_month) on public.savings_goals to authenticated;
grant select on public.savings_movements to authenticated;

-- Quanto guardar por mês até o prazo, contando o mês atual: (alvo − saldo) ÷ meses, para cima no centavo.
create or replace view public.goal_balances with (security_invoker = true) as
  with b as (
    select g.id, g.name, g.target_cents, g.deadline_month, g.archived_at, g.created_at,
      coalesce(sum(case m.kind when 'deposit' then m.amount_cents else -m.amount_cents end), 0)::bigint as balance_cents,
      count(m.id)::int as movement_count
    from public.savings_goals g
    left join public.savings_movements m on m.goal_id = g.id
    group by g.id
  ), months as (
    select b.*,
      (extract(year from age(b.deadline_month, date_trunc('month', public.today_sp())::date)) * 12
        + extract(month from age(b.deadline_month, date_trunc('month', public.today_sp())::date)) + 1)::int as months_left
    from b
  )
  select id, name, target_cents, deadline_month, archived_at, created_at, balance_cents, movement_count,
    case
      when deadline_month is null or archived_at is not null or balance_cents >= target_cents then null
      when months_left < 1 then target_cents - balance_cents
      else (target_cents - balance_cents + months_left - 1) / months_left
    end::bigint as monthly_cents
  from months;

grant select on public.goal_balances to authenticated;

-- Trava a caixinha do usuário (dois resgates ao mesmo tempo esperam um pelo outro) e devolve o saldo.
create or replace function private.lock_goal(p_goal uuid, p_open boolean)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_archived timestamptz;
begin
  select archived_at into v_archived from public.savings_goals
  where id = p_goal and user_id = auth.uid() for update;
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

revoke all on function private.lock_goal(uuid, boolean) from public, anon, authenticated;

-- Mesmo id enviado de novo (nova tentativa ou "Desfazer") não cria outra movimentação.
create or replace function private.add_movement(p_id uuid, p_goal uuid, p_kind text, p_amount_cents bigint, p_on date)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_balance bigint;
begin
  if auth.uid() is null then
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
  values (p_id, auth.uid(), p_goal, p_kind, p_amount_cents, p_on);
end;
$$;

revoke all on function private.add_movement(uuid, uuid, text, bigint, date) from public, anon, authenticated;

create or replace function public.goal_deposit(p_id uuid, p_goal uuid, p_amount_cents bigint, p_on date)
returns void
language sql
security definer
set search_path = ''
as $$
  select private.add_movement(p_id, p_goal, 'deposit', p_amount_cents, p_on);
$$;

create or replace function public.goal_withdraw(p_id uuid, p_goal uuid, p_amount_cents bigint, p_on date)
returns void
language sql
security definer
set search_path = ''
as $$
  select private.add_movement(p_id, p_goal, 'withdrawal', p_amount_cents, p_on);
$$;

-- Apaga uma movimentação; recusa se o saldo ficaria negativo.
create or replace function public.delete_goal_movement(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_move public.savings_movements;
  v_balance bigint;
begin
  select * into v_move from public.savings_movements where id = p_id and user_id = auth.uid();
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

-- Encerrar: se tem saldo, resgata tudo hoje (em São Paulo) e arquiva.
create or replace function public.close_goal(p_goal uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_balance bigint;
begin
  v_balance := private.lock_goal(p_goal, true);
  if v_balance > 0 then
    insert into public.savings_movements (id, user_id, goal_id, kind, amount_cents, occurred_on)
    values (gen_random_uuid(), auth.uid(), p_goal, 'withdrawal', v_balance, public.today_sp());
  end if;
  update public.savings_goals set archived_at = now() where id = p_goal;
end;
$$;

revoke all on function public.goal_deposit(uuid, uuid, bigint, date) from public, anon;
revoke all on function public.goal_withdraw(uuid, uuid, bigint, date) from public, anon;
revoke all on function public.delete_goal_movement(uuid) from public, anon;
revoke all on function public.close_goal(uuid) from public, anon;
grant execute on function public.goal_deposit(uuid, uuid, bigint, date) to authenticated;
grant execute on function public.goal_withdraw(uuid, uuid, bigint, date) to authenticated;
grant execute on function public.delete_goal_movement(uuid) to authenticated;
grant execute on function public.close_goal(uuid) to authenticated;

-- Sobra do mês com G (guardado) e S (resgatado). Mesma assinatura da Fase 1.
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
      (r.income + coalesce((select sum(amount_cents) from entries where kind = 'income'), 0))::bigint as income,
      r.fixed::bigint as fixed,
      coalesce((select sum(amount_cents) from entries where kind = 'expense'), 0)::bigint as variable,
      p.planned::bigint as planned,
      g.saved, g.withdrawn
    from recurring r, planned p, goals g
  )
  select income, fixed, variable, saved, withdrawn,
    income - fixed - variable - saved + withdrawn,
    income - fixed - planned - saved + withdrawn
  from totals
$$;

-- Demonstração: até 10 caixinhas e 100 movimentações.
create or replace function public.enforce_demo_limits()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count int;
  v_max int;
  v_detail text;
begin
  if not coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) then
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

create trigger savings_goals_demo_limits
  before insert on public.savings_goals
  for each row execute function public.enforce_demo_limits();

create trigger savings_movements_demo_limits
  before insert on public.savings_movements
  for each row execute function public.enforce_demo_limits();

-- Caixinhas da demonstração: reserva sem prazo e viagem com prazo, guardando nos 3 meses.
create or replace function private.seed_demo_goals_at(p_today date)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_start date := (date_trunc('month', p_today) - interval '2 months')::date;
  v_reserve uuid := gen_random_uuid();
  v_trip uuid := gen_random_uuid();
begin
  if v_user is null or not coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) then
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

revoke execute on function private.seed_demo_goals_at(date) from public, anon;
grant execute on function private.seed_demo_goals_at(date) to authenticated;

create or replace function public.seed_demo_data()
returns void
language sql
security invoker
set search_path = ''
as $$
  select private.seed_demo_data_at(public.today_sp());
  select private.seed_demo_goals_at(public.today_sp());
$$;
