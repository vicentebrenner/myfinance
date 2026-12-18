# MyFinance

[![CI](https://github.com/vicentebrenner/myfinance/actions/workflows/ci.yml/badge.svg)](https://github.com/vicentebrenner/myfinance/actions/workflows/ci.yml)
[![CodeQL](https://github.com/vicentebrenner/myfinance/actions/workflows/codeql.yml/badge.svg)](https://github.com/vicentebrenner/myfinance/actions/workflows/codeql.yml)
[![Deploy](https://github.com/vicentebrenner/myfinance/actions/workflows/deploy.yml/badge.svg)](https://github.com/vicentebrenner/myfinance/actions/workflows/deploy.yml)

Personal finance dashboard: income, fixed and day-to-day expenses, how much is left this month, and budgets by category. The UI is in Brazilian Portuguese.

Live at [vicentebrenner.com/myfinance](https://vicentebrenner.com/myfinance/). To look around without an account: [try the demo](https://vicentebrenner.com/myfinance/demonstracao) (fictional data, deleted after 24 hours). [Português](README.md)

<p>
  <img src="docs/screenshots/inicio-claro-celular-en.webp" alt="Home on mobile, light theme: forecast leftover, monthly budget and upcoming bills" width="260">
  <img src="docs/screenshots/inicio-escuro-celular-en.webp" alt="Home on mobile, dark theme" width="260">
</p>
<img src="docs/screenshots/lancamentos-claro-computador-en.webp" alt="Transactions on desktop, light theme, with search and filters" width="800">

## Features

- **Home:** forecast and realized leftover, money in and out, comparison with last month, monthly budget and bills due in the next 7 days.
- **Transactions:** quick entry, search, filters and sorting; delete with "Undo".
- **Fixed costs and income:** open-ended, fixed-term and installments ("3 of 10"), amount changes for "this month only" or "from now on", paid, pending and overdue.
- **Budget:** cap per category, copy from last month, state in words (Ok, Attention, Over).
- **Account:** e-mail and password or Google, 3-step onboarding, light and dark themes, Portuguese and English, two-step verification, CSV, ZIP and JSON export, account deletion.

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

A static SPA with no custom API: Postgres holds the financial rules and RLS isolates each user. More in [docs/architecture.md](docs/architecture.md) (Portuguese).

## Stack

React 19, Vite and TypeScript · Tailwind 4 · TanStack Query · Supabase (Postgres, Auth, RLS, pg_cron) · Render · Cloudflare Workers · Vitest, Playwright, axe and pgTAP · GitHub Actions, CodeQL, Dependabot and Lighthouse CI

## Run locally (Windows, PowerShell)

You need Node.js LTS, Git and Docker Desktop running.

```powershell
git clone https://github.com/vicentebrenner/myfinance.git
cd myfinance
npm ci
npx supabase start
Copy-Item .env.example .env.local
npm run dev
```

Fill `.env.local` with the `API URL` and publishable key printed by `supabase start`, then open http://localhost:5173/myfinance/.

## Tests

`npm run lint`, `typecheck` and `format:check` · `npm test` (unit) · `npm run db:test` (pgTAP: RLS, financial rules, demo) · `npm run test:api` (user isolation through the API) · `npm run test:e2e` (Playwright and axe, mobile and desktop) · `npm run lighthouse` (performance and accessibility ≥ 90). Details in [docs/testing.md](docs/testing.md).

## Key decisions

- [Static SPA + Supabase, no custom API](docs/adr/0001-static-spa-supabase.md)
- [Financial rules in Postgres](docs/adr/0002-financial-rules-in-postgres.md)
- [Money as integer cents](docs/adr/0003-money-in-integer-cents.md)
- [Subpath routing through Cloudflare](docs/adr/0004-subpath-routing-cloudflare.md)
- [Local Supabase for development and CI](docs/adr/0005-local-supabase-single-production.md)
- [Keep-alive through Cloudflare Cron](docs/adr/0007-keepalive-cloudflare-cron.md)
- [Amount versions for fixed costs](docs/adr/0008-recurring-amount-versions.md)

## License

MIT
