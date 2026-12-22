# Arquitetura

```mermaid
flowchart LR
  U[Navegador] --> CF[Cloudflare Worker<br/>myfinance.vicentebrenner.com]
  CF --> R[Render Static Site<br/>dist/myfinance]
  CF -->|/api/auth| A[Neon Auth]
  U -->|token + RLS| S[(Neon<br/>Postgres + Data API)]
  A --> S
  A -->|webhook de e-mail| CF
  CF -->|avisos e limpeza da demonstração| S
  GH[GitHub Actions] -->|migrations| S
  GH -->|deploy hook| R
```

- **Front:** React + Vite + TypeScript, SPA em `/myfinance/` (`base` do Vite e `basename` do React Router). Tema claro e escuro por tokens CSS (Tailwind 4).
- **Idiomas:** português e inglês, lado a lado no código com `tr('texto', 'text')` (`src/lib/i18n.ts`).
- **Login:** Neon Auth. O Worker repassa `/api/auth`, para o cookie ser do próprio site. O app usa um token de 15 minutos para falar com o banco.
- **Dados:** Neon. Toda tabela de usuário tem RLS `own_rows`; o papel `anonymous` não lê nada. Regras financeiras ficam no banco.
- **Roteamento:** Worker no modo keep.
- **Deploy:** CI verde na `main` → job no Environment `production` (segredos) → `db/migrate.sh` → deploy hook do Render. Se a migration falhar, o site não sobe.

## Pastas

| Pasta              | O que tem                                                     |
| ------------------ | ------------------------------------------------------------- |
| `src/app`          | rotas, tela inicial, tema                                     |
| `src/lib`          | dinheiro, datas, login e cliente do banco                     |
| `src/styles`       | tokens dos temas                                              |
| `db/migrations`    | schema versionado                                             |
| `db/dev`           | banco e login locais (Docker)                                 |
| `db/tests`         | testes pgTAP                                                  |
| `tests/api`        | isolamento entre usuários pela API                            |
| `tests/e2e`        | Playwright (celular e computador)                             |
| `tests/smoke`      | teste de fumaça em produção                                   |
| `scripts`          | checagens do build e prints do README (`npm run screenshots`) |
| `infra/cloudflare` | Worker: rotas, login, e-mails e avisos                        |
