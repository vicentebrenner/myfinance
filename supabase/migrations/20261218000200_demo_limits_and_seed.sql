-- Demonstração, mais firme:
-- 1. Limites também em categorias, orçamentos, pagamentos e mudanças de valor dos fixos; a contagem fica sob trava (duas
--    inserções ao mesmo tempo não passam do limite). Atualizar o que já existe continua valendo.
-- 2. A data do seed (só para testes) sai do schema exposto pela API: o app chama seed_demo_data().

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

create trigger categories_demo_limits
  before insert on public.categories
  for each row execute function public.enforce_demo_limits();

create trigger budgets_demo_limits
  before insert on public.budgets
  for each row execute function public.enforce_demo_limits();

create trigger recurring_payments_demo_limits
  before insert on public.recurring_payments
  for each row execute function public.enforce_demo_limits();

create trigger recurring_amounts_demo_limits
  before insert on public.recurring_amounts
  for each row execute function public.enforce_demo_limits();

create trigger recurring_overrides_demo_limits
  before insert on public.recurring_overrides
  for each row execute function public.enforce_demo_limits();

-- Schema fora da API (o PostgREST expõe só public): funções internas chamadas pelo SQL.
create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

drop function public.seed_demo_data(date);

create or replace function private.seed_demo_data_at(p_today date)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_today date := p_today;
  v_month date := date_trunc('month', v_today)::date;
  v_start date := (date_trunc('month', v_today) - interval '2 months')::date;
  v_item record;
  v_tx record;
  v_m date;
begin
  if v_user is null or not coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) then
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

revoke execute on function private.seed_demo_data_at(date) from public, anon;
grant execute on function private.seed_demo_data_at(date) to authenticated;

create or replace function public.seed_demo_data()
returns void
language sql
security invoker
set search_path = ''
as $$
  select private.seed_demo_data_at(public.today_sp());
$$;

revoke execute on function public.seed_demo_data() from public, anon;
grant execute on function public.seed_demo_data() to authenticated;
