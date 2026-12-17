-- Demonstração "Testar sem conta" (seção 7.12 da especificação): dados fictícios, limites e limpeza de 24 h.

create extension if not exists pg_cron with schema pg_catalog;

-- Limites da conta anônima. O JWT diz se é anônimo; conta real não tem limite.
create or replace function public.enforce_demo_limits()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count int;
  v_max int := case tg_table_name when 'transactions' then 300 else 30 end;
begin
  if not coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) then
    return new;
  end if;
  if tg_table_name = 'transactions' then
    select count(*) into v_count from public.transactions where user_id = new.user_id;
  else
    select count(*) into v_count from public.recurring_items where user_id = new.user_id;
  end if;
  if v_count >= v_max then
    raise exception 'demo_limit' using detail = case tg_table_name
      when 'transactions' then 'transactions' else 'recurring' end;
  end if;
  return new;
end;
$$;

revoke execute on function public.enforce_demo_limits() from public, anon, authenticated;

create trigger transactions_demo_limits
  before insert on public.transactions
  for each row execute function public.enforce_demo_limits();

create trigger recurring_items_demo_limits
  before insert on public.recurring_items
  for each row execute function public.enforce_demo_limits();

-- Dados fictícios da demonstração: só para JWT anônimo e conta vazia (categorias padrão não contam).
create or replace function public.seed_demo_data(p_today date default null)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_today date := coalesce(p_today, public.today_sp());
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

revoke execute on function public.seed_demo_data(date) from public, anon;
grant execute on function public.seed_demo_data(date) to authenticated;

-- A demonstração nunca vira conta real (seção 7.12): conta anônima não ganha e-mail, telefone nem senha.
create or replace function public.keep_demo_anonymous()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.is_anonymous and (not new.is_anonymous
    or new.email is distinct from old.email
    or new.email_change is distinct from old.email_change
    or new.phone is distinct from old.phone
    or new.phone_change is distinct from old.phone_change
    or new.encrypted_password is distinct from old.encrypted_password) then
    raise exception 'demo_account_is_temporary';
  end if;
  return new;
end;
$$;

revoke execute on function public.keep_demo_anonymous() from public, anon, authenticated;

create trigger auth_users_keep_demo_anonymous
  before update on auth.users
  for each row execute function public.keep_demo_anonymous();

-- Limpeza de hora em hora: anônimos com mais de 24 h. Os dados vão junto pela cascata de auth.users.
create or replace function public.cleanup_anonymous_users()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count integer;
begin
  delete from auth.users where is_anonymous and created_at < now() - interval '24 hours';
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

revoke execute on function public.cleanup_anonymous_users() from public, anon, authenticated;

select cron.schedule('cleanup-anonymous-users', '0 * * * *', 'select public.cleanup_anonymous_users()');
