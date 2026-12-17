# 0001. SPA estática + Supabase

**Status:** aceito (16/12/2026)

## Contexto

Projeto de portfólio, público, com custo zero além do domínio. Precisa de login, banco com isolamento por usuário e, no futuro, um app Flutter usando as mesmas regras.

## Decisão

React + Vite + TypeScript como SPA estática no Render Static Site. Supabase (Postgres, Auth, RLS) como backend. Sem servidor próprio.

## Consequências

- Hospedagem grátis e sem servidor para manter ou acordar.
- Toda a segurança de dados fica no banco (RLS), testada com pgTAP e pela API.
- O Flutter usa o mesmo Supabase sem uma API intermediária.
