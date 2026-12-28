-- O pagamento fica no mês em que a fatura fecha: mudar o vencimento do cartão não troca mais as pagas.
-- O valor pago mostra o que entrou na fatura depois.
alter table public.card_payments
  add column amount_cents bigint,
  drop constraint card_payments_pkey;
update public.card_payments p set month = (p.month - interval '1 month')::date
from public.cards c where c.id = p.card_id and c.due_day <= c.closing_day;
alter table public.card_payments add primary key (card_id, month);
grant insert (amount_cents) on public.card_payments to authenticated;

drop function public.card_bills(date);
create function public.card_bills(p_today date default null)
returns table (card_id uuid, month date, starts_on date, closes_on date, due_on date,
  total_cents bigint, purchases int, paid_on date, status text,
  paid_cents bigint)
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
    end,
    p.amount_cents
  from dated d
  cross join today
  left join public.card_payments p
    on p.card_id = d.card_id and p.month = date_trunc('month', d.closes_on)::date
  order by 1, 2
$$;
revoke all on function public.card_bills(date) from public;
grant execute on function public.card_bills(date) to authenticated;

create or replace function private.seed_demo_card_at(p_today date) returns void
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
  insert into public.card_payments (card_id, month, paid_on, amount_cents)
  select b.card_id, date_trunc('month', b.closes_on)::date, least(b.due_on, p_today), b.total_cents
  from public.card_bills(p_today) b
  where b.closes_on <= p_today;
end;
$$;
