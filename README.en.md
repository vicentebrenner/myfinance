# MyFinance

[![CI](https://github.com/vicentebrenner/myfinance/actions/workflows/ci.yml/badge.svg)](https://github.com/vicentebrenner/myfinance/actions/workflows/ci.yml)
[![CodeQL](https://github.com/vicentebrenner/myfinance/actions/workflows/codeql.yml/badge.svg)](https://github.com/vicentebrenner/myfinance/actions/workflows/codeql.yml)
[![Deploy](https://github.com/vicentebrenner/myfinance/actions/workflows/deploy.yml/badge.svg)](https://github.com/vicentebrenner/myfinance/actions/workflows/deploy.yml)

Personal finance dashboard: income, fixed and day-to-day expenses, how much is left this month, and budgets by category.

Live at [vicentebrenner.com/myfinance](https://vicentebrenner.com/myfinance/). To look around without an account: [try the demo](https://vicentebrenner.com/myfinance/demonstracao) (fictional data, deleted after 24 hours). [Português](README.md)

<p>
  <img src="docs/screenshots/inicio-claro-celular-en.webp" alt="Home on mobile, light theme: forecast leftover, monthly budget and upcoming bills" width="260">
  <img src="docs/screenshots/inicio-escuro-celular-en.webp" alt="Home on mobile, dark theme" width="260">
</p>
<img src="docs/screenshots/lancamentos-claro-computador-en.webp" alt="Transactions on desktop, light theme, with search and filters" width="800">

## Features

- **Home:** what is left this month, budget and bills due in the next 7 days.
- **Transactions:** quick entry, search and filters.
- **Fixed costs and income:** recurring bills and installments, with one tap to mark as paid.
- **Budget and savings goals:** a cap per category and goals to save towards.
- **Closing and forecast:** close the month, see the history and the months ahead.
- **Account:** e-mail or Google sign-in, two-step verification, light and dark themes, Portuguese and English, four currencies, spreadsheet import (CSV or Excel), data export and backup restore.

## Architecture

```mermaid
flowchart LR
  U[Browser] --> CF[Cloudflare Worker<br/>/myfinance*]
  CF --> R[Render<br/>static site]
  U -->|supabase-js + RLS| S[(Supabase<br/>Postgres + Auth)]
  S -->|hourly pg_cron| S
  GH[GitHub Actions] -->|migrations and deploy| S
  GH --> R
```

A static SPA with no custom API: Postgres holds the financial rules and RLS isolates each user.

## Stack

React 19, Vite and TypeScript · Tailwind 4 · TanStack Query · Supabase (Postgres, Auth, RLS, pg_cron) · Render · Cloudflare Workers · Vitest, Playwright, axe and pgTAP · GitHub Actions, CodeQL, Dependabot and Lighthouse CI

## Run locally

You need Node.js LTS, Git and Docker running.

```powershell
git clone https://github.com/vicentebrenner/myfinance.git
cd myfinance
npm ci
npx supabase start
Copy-Item .env.example .env.local
npm run dev
```

Fill `.env.local` with the `API URL` and publishable key printed by `supabase start`, then open http://localhost:5173/myfinance/.

Tests: `npm test` (unit), `npm run db:test` (database), `npm run test:api` (user isolation) and `npm run test:e2e` (screens, mobile and desktop).

## Documentation (Portuguese)

[Architecture](docs/architecture.md) · [Database](docs/database.md) · [Financial rules](docs/financial-rules.md)

## License

MIT
