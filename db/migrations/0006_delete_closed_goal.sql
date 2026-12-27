-- Excluir uma caixinha encerrada, com as movimentações: os valores saem do resumo dos meses.
create function public.delete_closed_goal(p_goal uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.lock_goal(p_goal, false);
  if exists (select 1 from public.savings_goals
    where id = p_goal and user_id = private.uid() and archived_at is null) then
    raise exception 'goal_open';
  end if;
  delete from public.savings_movements where goal_id = p_goal and user_id = private.uid();
  delete from public.savings_goals where id = p_goal and user_id = private.uid();
end;
$$;
revoke all on function public.delete_closed_goal(uuid) from public;
grant execute on function public.delete_closed_goal(uuid) to authenticated;
