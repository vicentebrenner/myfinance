# MyFinance

[![CI](https://github.com/vicentebrenner/myfinance/actions/workflows/ci.yml/badge.svg)](https://github.com/vicentebrenner/myfinance/actions/workflows/ci.yml)
[![CodeQL](https://github.com/vicentebrenner/myfinance/actions/workflows/codeql.yml/badge.svg)](https://github.com/vicentebrenner/myfinance/actions/workflows/codeql.yml)
[![Deploy](https://github.com/vicentebrenner/myfinance/actions/workflows/deploy.yml/badge.svg)](https://github.com/vicentebrenner/myfinance/actions/workflows/deploy.yml)

Painel financeiro pessoal: o que entra, os gastos fixos e do dia a dia, quanto sobra no mês e o orçamento por categoria.

No ar em [myfinance.vicentebrenner.com](https://myfinance.vicentebrenner.com/). Para ver sem criar conta: [Testar sem conta](https://myfinance.vicentebrenner.com/demonstracao) (dados fictícios, apagados em 24 horas). [English](README.en.md)

<p>
  <img src="docs/screenshots/inicio-claro-celular.webp" alt="Início no celular, tema claro: sobra prevista, entradas, saídas e vencimentos" width="260">
  <img src="docs/screenshots/inicio-escuro-celular.webp" alt="Início no celular, tema escuro" width="260">
</p>
<img src="docs/screenshots/lancamentos-claro-computador.webp" alt="Lançamentos no computador, tema claro, com pesquisa e filtros" width="800">

## O que faz

- **Início:** sobra do mês, orçamento e o que vence nos próximos 7 dias.
- **Lançamentos:** lançar em poucos toques, pesquisar e filtrar.
- **Gastos fixos e renda:** o que se repete todo mês, com parcelas e um toque para marcar como pago.
- **Orçamento e caixinhas:** limite por categoria e metas para guardar dinheiro.
- **Fechamento e previsão:** fechar o mês, ver o histórico e os próximos meses.
- **Conta:** login com e-mail ou Google, tema claro e escuro, português e inglês, quatro moedas, importação de planilha (CSV ou Excel), exportação dos dados e restauração de backup.
- **Avisos:** lembrete das contas perto de vencer, no celular ou no computador.
- **Android:** app em Flutter que abre o MyFinance em tela cheia e acompanha cada atualização do site.

## Arquitetura

```mermaid
flowchart LR
  U[Navegador ou app Android] --> CF[Cloudflare Worker]
  CF --> R[Render<br/>site estático]
  CF -->|/api/auth| S
  U -->|RLS| S[(Neon<br/>Postgres + Auth)]
  CF -->|avisos| S
  GH[GitHub Actions] -->|migrations e deploy| S
  GH --> R
```

SPA estática sem API própria: o Postgres guarda as regras financeiras e o RLS isola cada usuário.

## Stack

React 19, Vite e TypeScript · Tailwind 4 · TanStack Query · Neon (Postgres, Auth, Data API, RLS) · Render · Cloudflare Workers · Flutter (Android) · Sentry · Vitest, Playwright, axe e pgTAP · GitHub Actions, CodeQL, Dependabot e Lighthouse CI

## Rodar localmente

Precisa de Node.js LTS, Git e Docker aberto.

```powershell
git clone https://github.com/vicentebrenner/myfinance.git
cd myfinance
npm ci
npm run db:start
Copy-Item .env.example .env.local
npm run dev
```

Abra http://localhost:5173/myfinance/.

Testes: `npm test` (unitários), `npm run db:test` (banco), `npm run test:api` (isolamento entre usuários) e `npm run test:e2e` (telas, no celular e no computador). Para desligar o banco: `npm run db:stop`.

## Documentação

[Arquitetura](docs/architecture.md) · [Banco de dados](docs/database.md) · [Regras financeiras](docs/financial-rules.md)

## Licença

MIT
