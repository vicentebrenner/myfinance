-- O que a pessoa disse que não é assinatura nem cobrança repetida: vale em todos os aparelhos.
create table public.dismissed_charges (
  user_id uuid not null default private.uid() references neon_auth."user" (id) on delete cascade,
  key text not null check (char_length(key) between 1 and 160),
  created_at timestamptz not null default now(),
  primary key (user_id, key)
);
alter table public.dismissed_charges enable row level security;
create policy own_rows on public.dismissed_charges to authenticated
  using (user_id = (select private.uid())) with check (user_id = (select private.uid()));
grant select, delete on public.dismissed_charges to authenticated;
grant insert (key) on public.dismissed_charges to authenticated;
create trigger dismissed_charges_account_limit after insert on public.dismissed_charges
  referencing new table as new_rows for each statement
  execute function private.enforce_account_limit('2000');
