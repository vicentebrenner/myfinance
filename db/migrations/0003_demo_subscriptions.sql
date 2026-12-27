-- A demonstração mostra a tela de assinaturas com exemplos que fazem sentido.
CREATE OR REPLACE FUNCTION private.seed_demo_data_at(p_today date) RETURNS void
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
        (3, 'Assinaturas', 2190, 'Spotify'),
        (4, 'Transporte', 2350, 'Uber'),
        (5, 'Assinaturas', 1490, 'iCloud'),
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
      values (gen_random_uuid(), 'expense',
        -- Assinatura repete o valor (e uma aumenta no mês atual); o resto muda todo mês, como na vida real.
        case
          when v_tx.description = 'Spotify' and i = 2 then 2390
          when v_tx.category = 'Assinaturas' then v_tx.amount
          else round(v_tx.amount * (array[0.92, 1.07, 1])[i + 1])
        end,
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
