-- Só nos testes: inserir um usuário já cria o perfil, como o app faz com ensure_profile.
alter table neon_auth."user" alter column name set default '', alter column "emailVerified" set default true;
create function public.test_profile() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.email not like 'demo-%' then
    perform private.create_profile(new.id, null);
  end if;
  return new;
end;
$$;
revoke execute on function public.test_profile() from public;
create trigger test_profile after insert on neon_auth."user" for each row execute function public.test_profile();
