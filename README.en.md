# MyFinance

[![CI](https://github.com/vicentebrenner/myfinance/actions/workflows/ci.yml/badge.svg)](https://github.com/vicentebrenner/myfinance/actions/workflows/ci.yml)
[![CodeQL](https://github.com/vicentebrenner/myfinance/actions/workflows/codeql.yml/badge.svg)](https://github.com/vicentebrenner/myfinance/actions/workflows/codeql.yml)
[![Deploy](https://github.com/vicentebrenner/myfinance/actions/workflows/deploy.yml/badge.svg)](https://github.com/vicentebrenner/myfinance/actions/workflows/deploy.yml)

A personal finance dashboard that answers one question: **how much will be left at the end of the month?** A complete, live project: design, front end, database, sign-in, Android app, tests and deployment.

**[Open the app](https://myfinance.vicentebrenner.com/)** · **[Try the demo](https://myfinance.vicentebrenner.com/demonstracao)** (fictional data) · [Português](README.md)

![MyFinance home on desktop, light theme, and on mobile, dark theme](docs/screenshots/capa-en.webp)

## Features

- **Home:** projected surplus, budget and bills due in the next 7 days.
- **Transactions:** quick entry, search, filters, undo and purchase warranties.
- **Fixed expenses and income:** weekly, monthly and yearly bills, installments, with one tap to mark as paid.
- **Cards:** each month's bill, purchases in installments and a reminder before it is due.
- **Subscriptions:** finds what repeats every month in your transactions, what got more expensive and double charges.
- **Budget and savings goals:** a cap per category and goals that tell you how much to save each month.
- **Closing and forecast:** what changed in the month, history and the surplus for the next six.
- **Your data:** bank statement, card bill or spreadsheet import (OFX, CSV or Excel) that recognizes each category and asks when unsure, also straight from the phone's Share menu, export and backup restore.
- **Everywhere:** installable site, Android app, bill reminders, light and dark themes, Portuguese and English, four currencies.

<p align="center">
  <img src="docs/screenshots/fixos-en.webp" alt="Fixed expenses on mobile, with the month total and paid bills" width="24%">
  <img src="docs/screenshots/orcamento-en.webp" alt="Budget on mobile, with what is left to spend" width="24%">
  <img src="docs/screenshots/caixinhas-en.webp" alt="Savings goals on mobile, dark theme" width="24%">
  <img src="docs/screenshots/proximos-meses-en.webp" alt="Forecast for the next months on mobile, dark theme" width="24%">
</p>

<p align="center">
  <img src="docs/screenshots/lancamentos-en.webp" alt="Transactions on desktop, with search, filters and a chart by category" width="49%">
  <img src="docs/screenshots/historico-en.webp" alt="History on desktop, dark theme, with a chart of money in, out and left over" width="49%">
</p>

## Architecture

```mermaid
flowchart LR
  U[Browser or Android app] --> CF[Cloudflare Worker<br/>site + edge]
  CF -->|/api/auth| A[Neon Auth]
  U -->|token + RLS| S[(Neon Postgres<br/>Data API)]
  A --> S
  CF -->|reminders| S
  GH[GitHub Actions] -->|migrations| S
  GH -->|deploy| CF
```

**Decisions worth reading:**

- **Financial rules live in the database.** Surplus, budget and forecast are SQL functions, so the site and the app always show the same number.
- **Isolation in Postgres.** RLS on every user table, and composite foreign keys make it impossible to point at someone else's data.
- **Money as integer cents.** Exact sums, with no rounding errors.
- **First-party sign-in.** The Worker proxies authentication, so the cookie belongs to the site and works in Safari too.
- **Safe deployment order.** Green CI, then an atomic migration, then the site. If the migration fails, the site is not released.

More in [Architecture](docs/architecture.md) (Portuguese).

## Database

```mermaid
erDiagram
  users ||--o{ categories : ""
  users ||--o{ savings_goals : ""
  users ||--o{ month_closings : ""
  users ||--o{ cards : ""
  cards ||--o{ transactions : ""
  cards ||--o{ card_payments : ""
  categories ||--o{ transactions : ""
  categories ||--o{ recurring_items : ""
  categories ||--o{ budgets : ""
  recurring_items ||--o{ recurring_amounts : ""
  recurring_items ||--o{ recurring_overrides : ""
  recurring_items ||--o{ recurring_payments : ""
  savings_goals ||--o{ savings_movements : ""
  month_closings ||--o{ closing_adjustments : ""
```

Every table has an owner. Columns, relations and functions in [Database](docs/database.md); formulas in [Financial rules](docs/financial-rules.md) (both in Portuguese).

## Quality

| Layer         | How it is tested                                                                  |
| ------------- | --------------------------------------------------------------------------------- |
| Database      | 400+ pgTAP assertions on the rules and RLS                                        |
| Code          | 290+ Vitest tests                                                                 |
| API           | one user trying to read and change another user's data                            |
| Screens       | 70+ Playwright scenarios, on mobile and desktop                                   |
| Accessibility | axe inside the screen tests                                                       |
| Performance   | Lighthouse score of at least 90 and a 170 KB (gzip) cap on the initial JavaScript |
| Security      | CodeQL, Dependabot, a strict CSP and a secret scan of the build                   |

All of it runs on GitHub Actions on every push, before deployment.

## Stack

| Part       | Technologies                                                    |
| ---------- | --------------------------------------------------------------- |
| Front end  | React 19, TypeScript, Vite, Tailwind CSS 4, TanStack Query, Zod |
| Data       | PostgreSQL (Neon), Neon Auth, Data API, RLS, PL/pgSQL           |
| Edge       | Cloudflare Workers: routing, sign-in, e-mails and push          |
| Android    | Flutter                                                         |
| Testing    | Vitest, Playwright, axe, pgTAP, Lighthouse CI                   |
| Operations | GitHub Actions, Cloudflare Workers, Docker, Sentry              |

## Run locally

You need Node.js LTS, Git and Docker running. The database and sign-in run in Docker, with no accounts to create.

```powershell
git clone https://github.com/vicentebrenner/myfinance.git
cd myfinance
npm ci
npm run db:start
Copy-Item .env.example .env.local
npm run dev
```

Open http://localhost:5173/myfinance/.

Tests: `npm test`, `npm run db:test`, `npm run test:api` and `npm run test:e2e`. To stop the database: `npm run db:stop`.

## Author

Vicente Brenner · [vicentebrenner.com](https://vicentebrenner.com/) · [GitHub](https://github.com/vicentebrenner)

[MIT](LICENSE) license.
