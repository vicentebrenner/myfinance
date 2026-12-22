-- Imita os papéis do Neon para os testes locais.
create role neondb_owner login createrole bypassrls;
create role neon_auth;
create role authenticated;
create role anonymous;
grant authenticated, anonymous to neondb_owner;
alter schema public owner to neondb_owner;
grant create on database postgres to neondb_owner;
create schema tap;
grant usage on schema tap to public;
create extension pgtap schema tap;
alter database postgres set search_path = public, tap;
create role authenticator login noinherit;
grant authenticated, anonymous to authenticator;
