# MyFinance

[![CI](https://github.com/vicentebrenner/myfinance/actions/workflows/ci.yml/badge.svg)](https://github.com/vicentebrenner/myfinance/actions/workflows/ci.yml)
[![CodeQL](https://github.com/vicentebrenner/myfinance/actions/workflows/codeql.yml/badge.svg)](https://github.com/vicentebrenner/myfinance/actions/workflows/codeql.yml)

Painel financeiro pessoal: entradas, gastos fixos e variáveis, sobra do mês, orçamento por categoria e caixinhas.

**Em construção.** Fase 0 (fundação) no ar em [vicentebrenner.com/myfinance](https://vicentebrenner.com/myfinance/). [English](README.en.md)

## Stack

React, Vite e TypeScript · Tailwind · Supabase (Postgres, Auth, RLS) · Render · Cloudflare Workers · Vitest, Playwright e pgTAP · GitHub Actions, CodeQL e Lighthouse CI

## Destaques

- Isolamento entre usuários garantido por RLS e testado no banco (pgTAP) e pela API.
- Dinheiro em centavos inteiros, sem ponto flutuante.
- Regras financeiras no Postgres, iguais para a web e o futuro app Flutter.
- Migrations só vão para produção pela main, depois da CI verde.

## Documentação

[Arquitetura](docs/architecture.md) · [Rodar localmente](docs/setup.md) · [Deploy](docs/deploy.md) · [Decisões (ADRs)](docs/adr) · [Especificação](docs/superpowers/specs/2026-12-16-myfinance-design.md)

## Licença

MIT
