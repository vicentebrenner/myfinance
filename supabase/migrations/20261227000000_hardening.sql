-- Tabela ou função nova só fica acessível pela API com um grant explícito.
revoke all on public.goal_balances from anon, authenticated;
grant select on public.goal_balances to authenticated;
alter default privileges for role postgres in schema public revoke all on tables from anon, authenticated;
alter default privileges for role postgres in schema public revoke all on sequences from anon, authenticated;
alter default privileges for role postgres in schema public revoke execute on functions from anon, authenticated;

-- Teto por conta, bem acima do uso real: uma conta sozinha não enche o banco.
create function private.enforce_account_limit() returns trigger
language plpgsql security definer set search_path = '' as $$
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
$$;
revoke execute on function private.enforce_account_limit() from public, anon, authenticated;

do $$
declare
  t record;
begin
  for t in
    select * from (values
      ('transactions', 50000), ('categories', 300), ('recurring_items', 1000),
      ('recurring_amounts', 20000), ('recurring_overrides', 20000), ('recurring_payments', 20000),
      ('budgets', 20000), ('closing_adjustments', 20000), ('savings_goals', 200), ('savings_movements', 20000)
    ) as l (name, max_rows)
  loop
    execute format(
      'create trigger %I after insert on public.%I referencing new table as new_rows
        for each statement execute function private.enforce_account_limit(%L)',
      t.name || '_account_limit', t.name, t.max_rows);
  end loop;
end;
$$;
