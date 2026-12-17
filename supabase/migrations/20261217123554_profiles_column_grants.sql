-- O app só edita nome, tema e primeiro acesso; o resto do perfil é do banco.
revoke all on public.profiles from authenticated;
grant select on public.profiles to authenticated;
grant update (display_name, theme, onboarding_done) on public.profiles to authenticated;
