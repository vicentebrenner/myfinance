# MyFinance

[![CI](https://github.com/vicentebrenner/myfinance/actions/workflows/ci.yml/badge.svg)](https://github.com/vicentebrenner/myfinance/actions/workflows/ci.yml)
[![CodeQL](https://github.com/vicentebrenner/myfinance/actions/workflows/codeql.yml/badge.svg)](https://github.com/vicentebrenner/myfinance/actions/workflows/codeql.yml)
[![Deploy](https://github.com/vicentebrenner/myfinance/actions/workflows/deploy.yml/badge.svg)](https://github.com/vicentebrenner/myfinance/actions/workflows/deploy.yml)

Painel financeiro pessoal: o que entra, os gastos fixos e do dia a dia, quanto sobra no mês e o orçamento por categoria.

No ar em [vicentebrenner.com/myfinance](https://vicentebrenner.com/myfinance/). Para ver sem criar conta: [Testar sem conta](https://vicentebrenner.com/myfinance/demonstracao) (dados fictícios, apagados em 24 horas). [English](README.en.md)

<p>
  <img src="docs/screenshots/inicio-claro-celular.webp" alt="Início no celular, tema claro: sobra prevista, orçamento do mês e vencimentos" width="260">
  <img src="docs/screenshots/inicio-escuro-celular.webp" alt="Início no celular, tema escuro" width="260">
</p>
<img src="docs/screenshots/lancamentos-claro-computador.webp" alt="Lançamentos no computador, tema claro, com pesquisa e filtros" width="800">

## O que faz

- **Início:** sobra prevista e realizada, entra e sai, comparação com o mês anterior, orçamento do mês e o que vence nos próximos 7 dias.
- **Lançamentos:** lançar em poucos toques, pesquisar, filtrar e ordenar; apagar com "Desfazer".
- **Fixos e receitas:** sem fim, com fim e parcelados ("3 de 10"), mudança de valor "só este mês" ou "daqui pra frente", pago, pendente e atrasado.
- **Orçamento:** teto por categoria, copiar do mês anterior, estado em texto (Ok, Atenção, Passou).
- **Conta:** e-mail e senha ou Google, primeiro acesso em 3 passos, tema claro e escuro, português e inglês, verificação em duas etapas, exportar CSV, ZIP e JSON, excluir conta.

## Arquitetura

```mermaid
flowchart LR
  U[Navegador] --> CF[Cloudflare Worker<br/>/myfinance*]
  CF --> R[Render<br/>site estático]
  U -->|supabase-js + RLS| S[(Supabase<br/>Postgres + Auth)]
  S -->|pg_cron de hora em hora| S
  GH[GitHub Actions] -->|migrations e deploy| S
  GH --> R
```

SPA estática sem API própria: o Postgres guarda as regras financeiras e o RLS isola cada usuário. Mais em [docs/architecture.md](docs/architecture.md).

## Stack

React 19, Vite e TypeScript · Tailwind 4 · TanStack Query · Supabase (Postgres, Auth, RLS, pg_cron) · Render · Cloudflare Workers · Vitest, Playwright, axe e pgTAP · GitHub Actions, CodeQL, Dependabot e Lighthouse CI

## Rodar localmente (Windows, PowerShell)

Precisa de Node.js LTS, Git e Docker Desktop aberto.

```powershell
git clone https://github.com/vicentebrenner/myfinance.git
cd myfinance
npm ci
npx supabase start
Copy-Item .env.example .env.local
npm run dev
```

Preencha o `.env.local` com a `API URL` e a chave publishable que o `supabase start` mostra. Abra http://localhost:5173/myfinance/. Detalhes em [docs/setup.md](docs/setup.md).

## Testes

`npm run lint`, `typecheck` e `format:check` · `npm test` (unitários) · `npm run db:test` (pgTAP: RLS, regras financeiras, demonstração) · `npm run test:api` (isolamento entre usuários pela API) · `npm run test:e2e` (Playwright e axe, celular e computador) · `npm run lighthouse` (desempenho e acessibilidade ≥ 90). Como cada camada funciona: [docs/testing.md](docs/testing.md).

## Decisões principais

- [SPA estática + Supabase, sem API própria](docs/adr/0001-static-spa-supabase.md)
- [Regras financeiras no Postgres](docs/adr/0002-financial-rules-in-postgres.md)
- [Dinheiro em centavos inteiros](docs/adr/0003-money-in-integer-cents.md)
- [Subcaminho pelo Cloudflare](docs/adr/0004-subpath-routing-cloudflare.md)
- [Supabase local para desenvolvimento e CI](docs/adr/0005-local-supabase-single-production.md)
- [Keep-alive pelo Cron do Cloudflare](docs/adr/0007-keepalive-cloudflare-cron.md)
- [Versões de valor para gastos fixos](docs/adr/0008-recurring-amount-versions.md)

## Documentação

[Arquitetura](docs/architecture.md) · [Banco de dados](docs/database.md) · [Regras financeiras](docs/financial-rules.md) · [Segurança](docs/security.md) · [Testes](docs/testing.md) · [Rodar localmente](docs/setup.md) · [Deploy](docs/deploy.md) · [Especificação](docs/superpowers/specs/2026-12-16-myfinance-design.md)

## Licença

MIT
