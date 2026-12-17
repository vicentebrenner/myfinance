# MyFinance

[![CI](https://github.com/vicentebrenner/myfinance/actions/workflows/ci.yml/badge.svg)](https://github.com/vicentebrenner/myfinance/actions/workflows/ci.yml)
[![CodeQL](https://github.com/vicentebrenner/myfinance/actions/workflows/codeql.yml/badge.svg)](https://github.com/vicentebrenner/myfinance/actions/workflows/codeql.yml)

Personal finance dashboard: income, fixed and variable expenses, monthly leftover, category budgets and savings goals. The UI is in Brazilian Portuguese.

**Work in progress.** Phase 0 (foundation) is live at [vicentebrenner.com/myfinance](https://vicentebrenner.com/myfinance/). [Português](README.md)

## Stack

React, Vite and TypeScript · Tailwind · Supabase (Postgres, Auth, RLS) · Render · Cloudflare Workers · Vitest, Playwright and pgTAP · GitHub Actions, CodeQL and Lighthouse CI

## Highlights

- Per-user isolation enforced by Row Level Security and tested in the database (pgTAP) and through the API.
- Money stored as integer cents, no floating point.
- Financial rules live in Postgres, shared by the web app and the future Flutter app.
- Migrations reach production only after manual approval.

## Docs (Portuguese)

[Architecture](docs/architecture.md) · [Local setup](docs/setup.md) · [Deploy](docs/deploy.md) · [ADRs](docs/adr)

## License

MIT
