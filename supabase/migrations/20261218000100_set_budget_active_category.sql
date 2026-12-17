-- Teto só para categoria ativa: arquivada não aparece no Orçamento e não ganha teto novo.
create or replace function public.set_budget(p_category_id uuid, p_month date, p_amount_cents bigint)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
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
