-- Avisos no aparelho (Web Push). O pg_cron separa os alertas de cada pessoa e o Worker envia.
create table private.push_subscriptions (
  endpoint text primary key check (
    char_length(endpoint) <= 1000
    and endpoint ~ '^https://(fcm\.googleapis\.com|web\.push\.apple\.com|updates\.push\.services\.mozilla\.com|[a-z0-9-]+\.notify\.windows\.com)/'
  ),
  user_id uuid not null references auth.users on delete cascade,
  p256dh text not null check (p256dh ~ '^[A-Za-z0-9_-]{87}$'),
  auth text not null check (auth ~ '^[A-Za-z0-9_-]{22}$'),
  created_at timestamptz not null default now()
);
create index push_subscriptions_user on private.push_subscriptions (user_id);

-- A chave do alerta fica guardada depois do envio: cada um sai uma vez só.
create table private.push_outbox (
  user_id uuid not null references auth.users on delete cascade,
  key text not null,
  alert jsonb not null,
  queued_at timestamptz not null default now(),
  sent_at timestamptz,
  primary key (user_id, key)
);
create index push_outbox_waiting on private.push_outbox (queued_at) where sent_at is null;

alter table private.push_subscriptions enable row level security;
alter table private.push_outbox enable row level security;
revoke all on private.push_subscriptions, private.push_outbox from public, anon, authenticated;

create function public.save_push_subscription(p_endpoint text, p_p256dh text, p_auth text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
begin
  if v_user is null or exists (select 1 from auth.users where id = v_user and is_anonymous) then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  -- O aparelho é de quem entrou nele por último.
  insert into private.push_subscriptions (endpoint, user_id, p256dh, auth)
  values (p_endpoint, v_user, p_p256dh, p_auth)
  on conflict (endpoint) do update
    set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth, created_at = now();
  -- Até 4 aparelhos: entra o novo, sai o mais antigo.
  delete from private.push_subscriptions
  where user_id = v_user and endpoint <> p_endpoint and endpoint not in (
    select s.endpoint from private.push_subscriptions s
    where s.user_id = v_user and s.endpoint <> p_endpoint
    order by s.created_at desc limit 3
  );
end;
$$;

-- Sem endereço, tira todos os aparelhos da conta.
create function public.remove_push_subscription(p_endpoint text default null)
returns void
language sql
security definer
set search_path = ''
as $$
  delete from private.push_subscriptions
  where user_id = auth.uid() and (p_endpoint is null or endpoint = p_endpoint);
$$;

-- Roda como dono, mas lê os alertas no papel de cada pessoa, com o RLS valendo.
create function private.queue_pushes(p_today date default null)
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_owner text := current_user;
  v_user uuid;
  v_alerts jsonb;
begin
  delete from private.push_outbox
  where (sent_at is null and queued_at < now() - interval '12 hours')
    or sent_at < now() - interval '1 year';
  for v_user in select distinct s.user_id from private.push_subscriptions s loop
    begin
      perform set_config('request.jwt.claims', jsonb_build_object('sub', v_user, 'role', 'authenticated')::text, true);
      perform set_config('role', 'authenticated', true);
      select jsonb_agg(to_jsonb(n)) into v_alerts
      from public.notifications(p_today) n
      where n.kind in ('late', 'due', 'budget_80', 'budget_over');
      perform set_config('role', v_owner, true);
      insert into private.push_outbox (user_id, key, alert)
      select v_user, a ->> 'key', a from jsonb_array_elements(coalesce(v_alerts, '[]')) a
      on conflict do nothing;
    exception when others then
      -- O erro de uma conta não pode parar as outras.
      raise warning 'queue_pushes: %', sqlerrm;
    end;
  end loop;
  perform set_config('request.jwt.claims', '', true);
end;
$$;

-- Só o Worker conhece o segredo; aqui fica o resumo dele.
create function private.check_push_secret(p_secret text)
returns void
language plpgsql
stable
set search_path = ''
as $$
begin
  if encode(sha256(convert_to(coalesce(p_secret, ''), 'utf8')), 'hex') <> 'be790774422c6cdf47b38af1b7f0a5d26fbc4029c235ac82f196dde1e23b3ab6' then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
end;
$$;

create function public.take_pushes(p_secret text)
returns table (endpoint text, p256dh text, auth text, language text, alerts jsonb)
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.check_push_secret(p_secret);
  return query
  with people as (
    select o.user_id from private.push_outbox o
    where o.sent_at is null group by o.user_id order by min(o.queued_at), o.user_id limit 10
  ),
  taken as (
    update private.push_outbox o set sent_at = now()
    from people p where o.user_id = p.user_id and o.sent_at is null
    returning o.user_id, o.alert
  ),
  grouped as (
    select t.user_id, jsonb_agg(t.alert) as alerts from taken t group by t.user_id
  )
  select s.endpoint, s.p256dh, s.auth, p.language, g.alerts
  from grouped g
  join private.push_subscriptions s on s.user_id = g.user_id
  join public.profiles p on p.user_id = g.user_id;
end;
$$;

create function public.drop_pushes(p_secret text, p_endpoints text[])
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.check_push_secret(p_secret);
  delete from private.push_subscriptions where endpoint = any (p_endpoints);
end;
$$;

revoke all on function private.queue_pushes(date), private.check_push_secret(text) from public, anon, authenticated;
revoke all on function public.save_push_subscription(text, text, text), public.remove_push_subscription(text),
  public.take_pushes(text), public.drop_pushes(text, text[]) from public, anon, authenticated;
grant execute on function public.save_push_subscription(text, text, text), public.remove_push_subscription(text) to authenticated;
grant execute on function public.take_pushes(text), public.drop_pushes(text, text[]) to anon;

-- 8h50 em São Paulo; o Worker envia a partir das 9h.
select cron.schedule('queue-pushes', '50 11 * * *', 'select private.queue_pushes()');
