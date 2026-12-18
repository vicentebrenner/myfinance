-- Cor e ícone da categoria, iguais no app todo. Sem escolha: os da categoria padrão ou uma cor da vez.
alter table public.categories
  add column color text check (color in
    ('green', 'teal', 'blue', 'indigo', 'purple', 'pink', 'red', 'orange', 'yellow', 'brown', 'gray')),
  add column icon text check (icon ~ '^[a-z-]{1,24}$');

create or replace function private.category_look()
returns trigger
language plpgsql
set search_path = ''
as $$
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

revoke execute on function private.category_look() from public;

create trigger categories_look before insert or update on public.categories
  for each row execute function private.category_look();

update public.categories set color = null;
alter table public.categories alter column color set not null, alter column icon set not null;
grant insert (color, icon), update (color, icon) on public.categories to authenticated;

-- Moeda: muda só o símbolo e o formato, nunca converte. `news_seen`: última novidade já vista no sino.
alter table public.profiles
  add column currency text not null default 'BRL' check (currency in ('BRL', 'USD', 'EUR', 'GBP')),
  add column news_seen text check (char_length(news_seen) <= 40);
grant update (currency, news_seen) on public.profiles to authenticated;

-- Contas antigas sem nome: usa o do cadastro ou o do Google.
update public.profiles p
set display_name = left(n.name, 60)
from (
  select u.id, coalesce(
    nullif(btrim(u.raw_user_meta_data ->> 'display_name'), ''),
    nullif(btrim(u.raw_user_meta_data ->> 'full_name'), ''),
    nullif(btrim(u.raw_user_meta_data ->> 'name'), ''),
    (select nullif(btrim(coalesce(i.identity_data ->> 'full_name', i.identity_data ->> 'name')), '')
      from auth.identities i where i.user_id = u.id and i.provider = 'google' limit 1)
  ) as name
  from auth.users u
) n
where n.id = p.user_id and n.name is not null and coalesce(btrim(p.display_name), '') = '';

-- Corrige o valor de uma movimentação. O saldo continua sem poder ficar negativo.
create or replace function public.update_goal_movement(p_id uuid, p_amount_cents bigint)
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

revoke all on function public.update_goal_movement(uuid, bigint) from public, anon;
grant execute on function public.update_goal_movement(uuid, bigint) to authenticated;

-- Comprometido de p_month até p_to (o app usa dezembro). Sem p_to: 12 meses.
drop function public.recurring_commitments(date);
create function public.recurring_commitments(p_month date, p_to date default null)
returns table (id uuid, name text, total_cents bigint, end_month date)
language sql
stable
security invoker
set search_path = ''
as $$
  select i.id, i.name, sum(public.recurring_month_amount(i.id, m::date))::bigint, i.end_month
  from public.recurring_items i
  cross join generate_series(p_month, coalesce(p_to, (p_month + interval '11 months')::date), interval '1 month') m
  where i.kind = 'expense' and i.start_month <= m and (i.end_month is null or i.end_month >= m)
  group by i.id, i.name, i.end_month
  order by i.end_month nulls last, i.name
$$;

revoke all on function public.recurring_commitments(date, date) from public, anon;
grant execute on function public.recurring_commitments(date, date) to authenticated;

-- Renda também pode ser marcada (recebida). É só um lembrete: a sobra não muda.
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

-- Lançamentos que vieram de uma planilha: o mesmo import_id permite desfazer tudo de uma vez.
alter table public.transactions add column import_id uuid;
create index transactions_import_idx on public.transactions (user_id, import_id) where import_id is not null;
grant insert (import_id) on public.transactions to authenticated;

-- Conta só do Google não tem senha.
create or replace function public.has_password()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from auth.users where id = auth.uid() and coalesce(encrypted_password, '') <> ''
  )
$$;

revoke all on function public.has_password() from public, anon;
grant execute on function public.has_password() to authenticated;

-- Excluir a conta pede a senha, quando ela existe. Quem confere é o banco, não a tela.
drop function public.delete_my_account();
create function public.delete_my_account(p_password text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  v_hash text;
begin
  if uid is null then
    raise exception 'not signed in';
  end if;
  select nullif(encrypted_password, '') into v_hash from auth.users where id = uid;
  if v_hash is not null and extensions.crypt(coalesce(p_password, ''), v_hash) <> v_hash then
    -- Deixa lento tentar senhas em sequência.
    perform pg_sleep(1);
    raise exception 'wrong_password' using errcode = '28P01';
  end if;
  delete from auth.users where id = uid;
end;
$$;

revoke all on function public.delete_my_account(text) from public, anon;
grant execute on function public.delete_my_account(text) to authenticated;
