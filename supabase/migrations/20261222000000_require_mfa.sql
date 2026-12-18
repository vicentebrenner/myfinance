-- Quem ligou a verificação em duas etapas só acessa a API depois de digitar o código (token aal2).
-- Roda antes de cada pedido do PostgREST: vale para todas as tabelas e funções, sem mexer no RLS.
create or replace function private.require_mfa()
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if coalesce(auth.jwt() ->> 'aal', 'aal1') <> 'aal2'
    and exists (
      select 1 from auth.mfa_factors f where f.user_id = auth.uid() and f.status = 'verified'
    )
  then
    raise exception 'mfa_required' using errcode = 'insufficient_privilege';
  end if;
end;
$$;

-- O papel do pedido (inclusive anon) precisa conseguir chamar a função.
grant usage on schema private to anon, service_role;
revoke execute on function private.require_mfa() from public;
grant execute on function private.require_mfa() to anon, authenticated, service_role;

alter role authenticator set pgrst.db_pre_request = 'private.require_mfa';
notify pgrst, 'reload config';
