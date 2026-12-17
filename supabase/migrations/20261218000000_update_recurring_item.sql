-- Editar um fixo numa transação só: nome, categoria e dia (todos os meses) e, se mudou, o valor.
-- Antes eram duas chamadas: se a segunda falhasse, o nome ficava salvo sem o valor.
-- security invoker: o update passa pelo RLS e pelos grants de coluna; o valor usa set_recurring_amount.
create or replace function public.update_recurring_item(
  p_item uuid,
  p_name text,
  p_category_id uuid,
  p_due_day smallint,
  p_month date default null,
  p_amount_cents bigint default null,
  p_scope text default null
)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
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

revoke all on function public.update_recurring_item(uuid, text, uuid, smallint, date, bigint, text) from public, anon;
grant execute on function public.update_recurring_item(uuid, text, uuid, smallint, date, bigint, text) to authenticated;
