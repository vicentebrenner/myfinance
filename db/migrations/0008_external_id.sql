-- Código do banco (OFX): reconhece o lançamento importado mesmo que a descrição tenha mudado.
alter table public.transactions
  add column external_id text check (char_length(external_id) between 1 and 200);
grant insert (external_id) on public.transactions to authenticated;
