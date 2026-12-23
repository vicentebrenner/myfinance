# Arquitetura

```mermaid
flowchart LR
  U[Navegador ou app Android] --> CF[Cloudflare Worker + arquivos do site<br/>myfinance.vicentebrenner.com]
  CF -->|/api/auth| A[Neon Auth]
  U -->|token + RLS| S[(Neon<br/>Postgres + Data API)]
  A --> S
  A -->|webhook de e-mail| CF
  CF -->|avisos e limpeza da demonstração| S
  GH[GitHub Actions] -->|migrations| S
  GH -->|deploy| CF
```

- **Front:** React + Vite + TypeScript, SPA em `/myfinance/` (`base` do Vite e `basename` do React Router). Tema claro e escuro por tokens CSS (Tailwind 4).
- **Idiomas:** português e inglês, lado a lado no código com `tr('texto', 'text')` (`src/lib/i18n.ts`).
- **Login:** Neon Auth. O Worker repassa `/api/auth`, para o cookie ser do próprio site. O app usa um token de 15 minutos para falar com o banco.
- **Dados:** Neon. Toda tabela de usuário tem RLS `own_rows`; o papel `anonymous` não lê nada. Regras financeiras ficam no banco.
- **Site:** o Worker serve o build (`dist`), com os cabeçalhos de segurança, o cache e o 404 em `infra/cloudflare/src/site.ts` e `pages.ts`.
- **Deploy:** CI verde na `main` → build sem segredos → job no Environment `production` → `db/migrate.sh` → `wrangler deploy`. Se a migration falhar, o site não sobe.

## Login e acesso aos dados

```mermaid
sequenceDiagram
  participant N as Navegador
  participant W as Worker
  participant A as Neon Auth
  participant D as Data API + Postgres
  N->>W: e-mail e senha em /api/auth
  W->>A: repassa só o que é do login
  A-->>W: cookie de sessão
  W-->>N: cookie do próprio site
  N->>W: pede um token
  W->>A: confere a sessão
  A-->>N: JWT de 15 minutos
  N->>D: consulta com o JWT
  D-->>N: só as linhas do dono (RLS)
```

## Do commit ao ar

```mermaid
flowchart LR
  C[push na main] --> L[lint e tipos] & T[testes: código, banco, API e telas] & B[build e Lighthouse]
  L & T & B --> M[migration atômica]
  M --> S[deploy do site]
```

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
| `mobile`           | app Android (Flutter)                                         |
