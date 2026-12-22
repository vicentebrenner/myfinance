# MyFinance

[![CI](https://github.com/vicentebrenner/myfinance/actions/workflows/ci.yml/badge.svg)](https://github.com/vicentebrenner/myfinance/actions/workflows/ci.yml)
[![CodeQL](https://github.com/vicentebrenner/myfinance/actions/workflows/codeql.yml/badge.svg)](https://github.com/vicentebrenner/myfinance/actions/workflows/codeql.yml)
[![Deploy](https://github.com/vicentebrenner/myfinance/actions/workflows/deploy.yml/badge.svg)](https://github.com/vicentebrenner/myfinance/actions/workflows/deploy.yml)

Personal finance dashboard: income, fixed and day-to-day expenses, how much is left this month, and budgets by category.

Live at [myfinance.vicentebrenner.com](https://myfinance.vicentebrenner.com/). To look around without an account: [try the demo](https://myfinance.vicentebrenner.com/demonstracao) (fictional data, deleted after 24 hours). [Português](README.md)

<p>
  <img src="docs/screenshots/inicio-claro-celular-en.webp" alt="Home on mobile, light theme: projected surplus, income, spending and upcoming bills" width="260">
  <img src="docs/screenshots/inicio-escuro-celular-en.webp" alt="Home on mobile, dark theme" width="260">
</p>
<img src="docs/screenshots/lancamentos-claro-computador-en.webp" alt="Transactions on desktop, light theme, with search and filters" width="800">

## Features

- **Home:** what is left this month, budget and bills due in the next 7 days.
- **Transactions:** quick entry, search and filters.
- **Fixed costs and income:** recurring bills and installments, with one tap to mark as paid.
- **Budget and savings goals:** a cap per category and goals to save towards.
- **Closing and forecast:** close the month, see the history and the months ahead.
- **Account:** e-mail or Google sign-in, light and dark themes, Portuguese and English, four currencies, spreadsheet import (CSV or Excel), data export and backup restore.
- **Reminders:** a notification when a bill is about to be due, on mobile or desktop.
- **Android:** a Flutter app that opens MyFinance full screen and follows every site update.

## Architecture

```mermaid
flowchart LR
  U[Browser or Android app] --> CF[Cloudflare Worker]
  CF --> R[Render<br/>static site]
  CF -->|/api/auth| S
  U -->|RLS| S[(Neon<br/>Postgres + Auth)]
  CF -->|reminders| S
  GH[GitHub Actions] -->|migrations and deploy| S
  GH --> R
```

A static SPA with no custom API: Postgres holds the financial rules and RLS isolates each user.

## Stack

React 19, Vite and TypeScript · Tailwind 4 · TanStack Query · Neon (Postgres, Auth, Data API, RLS) · Render · Cloudflare Workers · Flutter (Android) · Sentry · Vitest, Playwright, axe and pgTAP · GitHub Actions, CodeQL, Dependabot and Lighthouse CI

## Run locally

You need Node.js LTS, Git and Docker running.

```powershell
git clone https://github.com/vicentebrenner/myfinance.git
cd myfinance
npm ci
npm run db:start
Copy-Item .env.example .env.local
npm run dev
```

Open http://localhost:5173/myfinance/.

Tests: `npm test` (unit), `npm run db:test` (database), `npm run test:api` (user isolation) and `npm run test:e2e` (screens, mobile and desktop). To stop the database: `npm run db:stop`.

## Documentation (Portuguese)

[Architecture](docs/architecture.md) · [Database](docs/database.md) · [Financial rules](docs/financial-rules.md)

## License

MIT
