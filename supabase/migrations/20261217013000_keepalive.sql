-- Keep-alive do Supabase grátis (seção 5.7): o Cron do Worker chama keepalive() uma vez por dia.
-- É uma escrita real no banco, e é a única coisa que o papel anon pode executar.

create schema if not exists ops;
revoke all on schema ops from public, anon, authenticated;

create table ops.heartbeat (
  id int primary key check (id = 1),
  pinged_at timestamptz not null default now()
);
insert into ops.heartbeat (id) values (1);
revoke all on ops.heartbeat from public, anon, authenticated;

create or replace function public.keepalive()
returns void
language sql
security definer
set search_path = ''
as $$
  update ops.heartbeat set pinged_at = now() where id = 1;
$$;

revoke execute on function public.keepalive() from public, authenticated;
grant execute on function public.keepalive() to anon;
