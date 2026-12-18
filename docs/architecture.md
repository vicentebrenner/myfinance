# Arquitetura

```mermaid
flowchart LR
  U[Navegador] --> CF[Cloudflare<br/>vicentebrenner.com]
  CF -->|/myfinance*<br/>Worker myfinance-edge| R[Render Static Site<br/>dist/myfinance]
  CF -->|resto do domínio| CH[Churrasdora]
  U -->|supabase-js<br/>chave pública| S[(Supabase<br/>Postgres + Auth + RLS)]
  CRON[Cron do Worker<br/>todo dia 6h] -->|rpc keepalive| S
  PGC[pg_cron<br/>de hora em hora] -->|cleanup_anonymous_users| S
  GHA[GitHub Actions<br/>todo dia] -->|confere o pg_cron| S
  GH[GitHub Actions] -->|migrations| S
  GH -->|deploy hook| R
```

- **Front:** React + Vite + TypeScript, SPA em `/myfinance/` (`base` do Vite e `basename` do React Router). Tema claro e escuro por tokens CSS (Tailwind 4).
- **Idiomas:** português e inglês, lado a lado no código com `tr('texto', 'text')` (`src/lib/i18n.ts`). O idioma é lido uma vez, ao abrir a página; trocar recarrega. Logado, vale `profiles.language`, gravado por `set_language`, que também traduz as categorias padrão e define o idioma dos e-mails (metadado `lang`). Os endereços ficam em português e a moeda é sempre BRL.
- **Dados:** Supabase. Toda tabela de usuário tem RLS `own_rows`; o papel `anon` não lê nada. Regras financeiras ficam no banco ([ADR 0002](adr/0002-financial-rules-in-postgres.md)).
- **Roteamento:** Worker no modo keep ([ADR 0004](adr/0004-subpath-routing-cloudflare.md)).
- **Deploy:** CI verde na `main` → job no Environment `production` (segredos) → `supabase db push` → deploy hook do Render. Se a migration falhar, o site não sobe.

## Pastas

| Pasta                     | O que tem                                                            |
| ------------------------- | -------------------------------------------------------------------- |
| `src/app`                 | rotas, tela inicial, tema                                            |
| `src/lib`                 | dinheiro, datas, cliente do Supabase, camada `api` (com modo `mock`) |
| `src/styles`              | tokens dos temas                                                     |
| `supabase/migrations`     | schema versionado                                                    |
| `supabase/tests/database` | testes pgTAP                                                         |
| `tests/api`               | isolamento entre usuários pela API                                   |
| `tests/e2e`               | Playwright (celular e computador)                                    |
| `tests/smoke`             | teste de fumaça em produção                                          |
| `scripts`                 | checagens do build e prints do README (`npm run screenshots`)        |
| `infra/cloudflare`        | Worker de roteamento e keep-alive                                    |
| `docs/adr`                | decisões de arquitetura                                              |
