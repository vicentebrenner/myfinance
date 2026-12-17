-- Estado do mês dos fixos (pago, pendente, atrasado), pagamento e total comprometido (seções 7.3 e 9).

-- "Hoje" sempre no dia de São Paulo, sem depender do fuso da sessão.
create or replace function public.today_sp(p_now timestamptz default now())
returns date
language sql
stable
set search_path = ''
as $$
  select (p_now at time zone 'America/Sao_Paulo')::date
$$;

-- Marca o mês como pago. Um valor diferente do planejado vira o ajuste "só este mês",
-- para existir um único valor por mês. Desmarcar é apagar a linha de recurring_payments.
create or replace function public.mark_paid(p_item uuid, p_month date, p_paid_on date, p_amount_cents bigint default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_item public.recurring_items;
begin
  select * into v_item from public.recurring_items
  where id = p_item and user_id = auth.uid()
  for update;
  if not found then
    raise exception 'item not found' using errcode = 'P0002';
  end if;

  if v_item.kind <> 'expense' then
    raise exception 'only expenses are paid' using errcode = '22023';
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

-- Itens que valem no mês, com o valor planejado, o vencimento e o estado.
-- p_today existe para os testes da virada do dia; o padrão é hoje em São Paulo.
create or replace function public.recurring_status(p_month date, p_today date default null)
returns table (
  id uuid,
  kind text,
  schedule text,
  name text,
  category_id uuid,
  due_day smallint,
  start_month date,
  end_month date,
  installments_total smallint,
  amount_cents bigint,
  due_on date,
  installment_number int,
  status text,
  paid_on date
)
language sql
stable
security invoker
set search_path = ''
as $$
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
      when i.kind = 'income' then null
      when p.item_id is not null then 'paid'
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

-- Quanto os gastos fixos e parcelas comprometem nos 12 meses a partir de p_month, e quando cada um termina.
create or replace function public.recurring_commitments(p_month date)
returns table (id uuid, name text, total_cents bigint, end_month date)
language sql
stable
security invoker
set search_path = ''
as $$
  select i.id, i.name, sum(public.recurring_month_amount(i.id, m::date))::bigint, i.end_month
  from public.recurring_items i
  cross join generate_series(p_month, p_month + interval '11 months', interval '1 month') m
  where i.kind = 'expense'
    and i.start_month <= (p_month + interval '11 months')::date
    and (i.end_month is null or i.end_month >= p_month)
  group by i.id, i.name, i.end_month
  order by i.end_month nulls last, i.name
$$;

revoke all on function public.today_sp(timestamptz) from public, anon;
revoke all on function public.mark_paid(uuid, date, date, bigint) from public, anon;
revoke all on function public.recurring_status(date, date) from public, anon;
revoke all on function public.recurring_commitments(date) from public, anon;
grant execute on function public.today_sp(timestamptz) to authenticated;
grant execute on function public.mark_paid(uuid, date, date, bigint) to authenticated;
grant execute on function public.recurring_status(date, date) to authenticated;
grant execute on function public.recurring_commitments(date) to authenticated;
