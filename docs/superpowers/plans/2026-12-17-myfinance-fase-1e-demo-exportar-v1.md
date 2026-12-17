# MyFinance Fase 1E — Demonstração, exportação e v1.0 — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Quem visita a página pública clica em "Testar sem conta" e entra numa conta anônima já cheia de dados fictícios (apagada em 24 h, com limites); quem tem conta exporta os lançamentos do período em CSV e tudo em ZIP; o app passa numa revisão de acessibilidade, ganha README com prints e documentação completa, e sai como v1.0. Em produção.

**Architecture:** Login anônimo do Supabase (Turnstile em produção). No banco: `seed_demo_data()` (`security invoker`, só para JWT anônimo e conta vazia, tudo numa transação, reaproveitando `create_recurring_item`, `mark_paid` e `set_budget`), trigger de limites que lê `auth.jwt() ->> 'is_anonymous'`, e `cleanup_anonymous_users()` (`security definer`) agendada de hora em hora no `pg_cron`. No front: página `/demonstracao` (o Turnstile só carrega ali, a página pública continua leve), banner no `AppLayout` para sessão anônima, e seção "Exportar" em Configurações que monta CSV no navegador (ZIP com `fflate`, carregado sob demanda).

**Tech Stack:** React 19, React Router 8, TanStack Query 5, `@supabase/supabase-js` 2, Tailwind 4, `fflate` (novo, só no chunk de exportação), Vitest + Testing Library, Playwright + axe, pgTAP, `pg_cron`, Supabase local.

**Spec:** `docs/superpowers/specs/2026-12-16-myfinance-design.md` (seções 5.3, 5.5, 6, 7.12, 7.14, 7.15, 9, 10, 11, 12, 13, 15 e 16). Roteiro: `docs/superpowers/plans/2026-12-17-myfinance-fase-1-roadmap.md`.

## Global Constraints

- Interface em pt-BR. Código, commits (Conventional Commits) e nomes técnicos em inglês.
- Sem PR: commit e push direto na `main` só depois de `npm run lint; npm run typecheck; npm run format:check; npm test; npm run db:test; npm run db:lint; npm run test:api; npm run test:e2e; npm run build; npm run check:bundle` passarem no PC.
- Banner, texto exato: "Você está numa demonstração. Os dados são fictícios e serão apagados em 24 horas." + botão "Criar minha conta".
- Limites da conta anônima: 300 lançamentos, 30 fixos ou receitas (caixinhas são Fase 2). Passou, recusa com mensagem clara.
- Limpeza: de hora em hora, apaga de `auth.users` os anônimos criados há mais de 24 h; os dados vão por cascata.
- A demonstração nunca vira conta real: "Criar minha conta" sai (signOut local) e abre `/criar-conta` do zero.
- CSV: UTF-8 com BOM, separador `;`, valores com vírgula decimal e sem milhar (`1234,56`), datas `AAAA-MM-DD`.
- Funções: `search_path = ''`; `seed_demo_data` execute só para `authenticated`; `cleanup_anonymous_users` sem execute para `public`, `anon` e `authenticated`.
- Dados fictícios em todo print. JS inicial até 170 KB gzip; `fflate` e o Turnstile não entram no JS inicial.
- Toda tela com dados: carregando, vazio, erro com "Tentar de novo" e sem conexão. Alvos ≥ 44 px, rótulos em todo campo, estado nunca só por cor.

## Review Focus

1. **Exportar mais de 1000 lançamentos:** o PostgREST devolve no máximo 1000 linhas por pedido; o CSV tem de vir completo. Teste: Task 3, `exportData.test.ts` (paginação até vir página incompleta).
2. **Descrição que começa com `=`, `+`, `-`, `@` ou tem `;`, aspas ou quebra de linha:** abre no Excel como texto, sem virar fórmula nem quebrar colunas. Teste: Task 3, `csv.test.ts`.
3. **Conta real chama `seed_demo_data()` (pela API, na mão):** recusa e não grava nada. Teste: Task 1, `demo.test.sql` e `demo.isolation.test.ts`.
4. **Limpeza não pode apagar conta real nem anônimo com menos de 24 h**, e não pode sobrar linha do anônimo velho em nenhuma tabela de `public`. Teste: Task 1, `demo.test.sql` (varre toda tabela com coluna `user_id`).
5. **Seed num dia 1 (mês atual quase vazio) e num dia 31:** nada com data futura, nenhum vencimento inválido, Início mostra números. Teste: Task 1, `demo.test.sql` com `today_sp` fixado por parâmetro.

---

### Task 1: Banco da demonstração

**Files:**
- Create: `supabase/migrations/<ts>_demo.sql`, `supabase/tests/database/demo.test.sql`, `tests/api/demo.isolation.test.ts`
- Modify: `supabase/config.jsonc` (`enable_anonymous_sign_ins: true`), `src/types/database.ts` (`npm run db:types`), `src/lib/errors.ts` + teste

**Interfaces:**
- Produces: `public.seed_demo_data(p_today date default null) returns void`; `public.cleanup_anonymous_users() returns integer` (quantos apagou); exceção `demo_limit` com `detail` `transactions` ou `recurring`; job `pg_cron` `cleanup-anonymous-users` em `0 * * * *`; `errorMessage()` em `src/lib/errors.ts` traduz `demo_limit`.

- [ ] **Step 1: pgTAP `demo.test.sql`** (falha: funções não existem)
  - JWT sem `is_anonymous` (conta real): `seed_demo_data()` lança `throws_ok` e não cria linha em `transactions`.
  - JWT anônimo (`"is_anonymous": true`): depois do seed, `profiles.onboarding_done = true`, existem lançamentos nos 3 meses (atual e 2 anteriores), ≥ 4 fixos (1 parcelado), 1 receita recorrente, orçamento de Mercado, Lazer e Transporte nos 3 meses; `month_summary(mês atual)` devolve renda > 0.
  - Segunda chamada não muda a contagem de lançamentos (conta não vazia → não faz nada).
  - Com `p_today = '2027-01-01'` e com `'2027-01-31'`: nenhum lançamento com `occurred_on > p_today`.
  - Limite: anônimo com 300 lançamentos → o 301º lança `demo_limit`; usuário real passa de 300 sem erro. Mesmo para o 31º fixo.
  - Limpeza: anônimo criado há 25 h com dados, anônimo de 1 h e conta real velha. `cleanup_anonymous_users()` devolve 1; o de 1 h e o real continuam; para o velho, um bloco `do` varre `information_schema.columns` (schema `public`, coluna `user_id`) e conta 0 linhas em toda tabela.
  - `cron.job` tem `cleanup-anonymous-users` com `0 * * * *`. `authenticated` não tem execute em `cleanup_anonymous_users`.
- [ ] **Step 2: `npm run db:test`** — Expected: FAIL nas funções que não existem.
- [ ] **Step 3: migração `<ts>_demo.sql`**
  - `create extension if not exists pg_cron with schema pg_catalog;`
  - Trigger `before insert` em `transactions` e `recurring_items` (`enforce_demo_limits`, `security definer` para contar as linhas do próprio `new.user_id`): só age se `coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false)`; conta as linhas do `new.user_id`; no limite, `raise exception 'demo_limit' using detail = 'transactions'|'recurring'`.
  - `seed_demo_data(p_today date default null)`: `security invoker`; `v_today := coalesce(p_today, public.today_sp())`; recusa (`raise exception 'not_anonymous'`) se o JWT não for anônimo; retorna sem fazer nada se o usuário já tem lançamento, fixo ou orçamento. Categorias pelas padrão (por nome). Dados, relativos ao mês de `v_today` (M) e aos dois anteriores:
    - Receita recorrente "Salário" R$ 5.200,00, dia 5, desde M-2.
    - Fixos desde M-2: Aluguel (Moradia) 1.500,00 dia 10; Internet (Contas) 99,90 dia 15; Celular (Contas) 49,90 dia 20; Streaming (Assinaturas) 39,90 dia 12; parcelado "Notebook" (Outros) 10× 350,00 dia 8.
    - Pago (`mark_paid`, `paid_on` = dia do vencimento) em M-2 e M-1; em M, pago se o dia de vencimento < dia de hoje, menos o Streaming (fica atrasado de propósito).
    - Lançamentos: uma lista fixa de ~10 por mês (Mercado, Alimentação, Transporte, Lazer, Saúde), dias espalhados no mês, com descrições como "Supermercado", "Uber", "Cinema"; em M, só os com dia ≤ dia de hoje. Uma entrada avulsa "Freela" R$ 800,00 em M-1.
    - Orçamento (`set_budget`) nos 3 meses: Mercado 900,00, Lazer 300,00, Transporte 400,00.
    - `profiles`: `onboarding_done = true`, `display_name = 'Visitante'`.
    - ids com `gen_random_uuid()`.
  - `cleanup_anonymous_users()`: `security definer`, `delete from auth.users where is_anonymous and created_at < now() - interval '24 hours'`, devolve o número de linhas.
  - `select cron.schedule('cleanup-anonymous-users', '0 * * * *', 'select public.cleanup_anonymous_users()');`
  - Grants e revokes conforme Global Constraints.
- [ ] **Step 4: `npm run db:reset; npm run db:test; npm run db:lint`** — Expected: PASS, sem avisos do lint.
- [ ] **Step 5: API `demo.isolation.test.ts`** — `signInAnonymously()`, `rpc('seed_demo_data')` ok e lê os próprios lançamentos; não vê lançamentos de um usuário A criado pelo helper; usuário real chamando `rpc('seed_demo_data')` recebe erro; anônimo chamando `rpc('cleanup_anonymous_users')` recebe erro de permissão. Run `npm run test:api` — Expected: PASS.
- [ ] **Step 6: `errors.ts`** — teste primeiro: erro com `message: 'demo_limit'` e `details: 'transactions'` vira "Na demonstração dá para ter até 300 lançamentos. Crie sua conta para continuar."; `recurring` vira "...até 30 fixos e receitas...". `npm test` — Expected: FAIL e depois PASS.
- [ ] **Step 7: Commit** `feat(demo): seed, limits and hourly cleanup of anonymous users`

### Task 2: Demonstração no front

**Files:**
- Create: `src/pages/Demo.tsx` + `Demo.test.tsx`, `src/features/demo/DemoBanner.tsx` + `DemoBanner.test.tsx`, `tests/e2e/demo.spec.ts`
- Modify: `src/app/router.tsx` (rota pública `demonstracao`), `src/pages/Landing.tsx` (link "Testar sem conta"), `src/app/layouts/AppLayout.tsx` (banner), `src/features/auth/client.ts` (`signOutAndLeave(scope, path = '/')`), `src/pages/Settings.tsx` (sem campo E-mail para anônimo), `src/features/auth/authErrors.ts` (limite de anônimos por IP)

**Interfaces:**
- Consumes: `seed_demo_data` (Task 1).
- Produces: rota `/demonstracao`; `useSession().session.user.is_anonymous` decide o banner.

- [ ] **Step 1: testes** — `Demo.test.tsx` (Supabase mockado como em `SignIn.test.tsx`): sem captcha, chama `signInAnonymously` e depois `rpc('seed_demo_data')` e navega para `/inicio`; erro no seed mostra Alert com "Tentar de novo" (que repete só o seed, sem novo login); com sessão já anônima, pula o login. `DemoBanner.test.tsx`: mostra o texto exato e "Criar minha conta" para `is_anonymous: true`; não renderiza para conta real; o botão chama `signOutAndLeave('local', '/criar-conta')`. `authErrors`: código `over_request_rate_limit` no login anônimo → "Muitas demonstrações abertas a partir desta rede. Tente de novo mais tarde." Run `npm test` — Expected: FAIL.
- [ ] **Step 2: implementar** — `Demo.tsx`: título "Preparando a demonstração", widget do captcha, começa sozinho quando `captcha.token !== null`; mostra "Criando dados fictícios..." enquanto roda. Landing: terceiro botão "Testar sem conta" → `/demonstracao`. Banner no topo do `AppLayout`, acima do conteúdo, `role="region"` com `aria-label="Demonstração"`.
- [ ] **Step 3: `npm test`** — Expected: PASS.
- [ ] **Step 4: e2e `demo.spec.ts`** — página pública → "Testar sem conta" → Início com "Sobra prevista" e valor, banner visível, Lançamentos com linhas; "Criar minha conta" → `/criar-conta`, e voltar a `/inicio` manda para Entrar. Run `npm run test:e2e` — Expected: PASS (inclusive os specs antigos).
- [ ] **Step 5: Commit** `feat(demo): try without an account with banner and exit to sign up`

### Task 3: Exportar CSV e ZIP

**Files:**
- Create: `src/features/export/csv.ts` + `csv.test.ts`, `src/features/export/exportData.ts` + `exportData.test.ts`, `src/features/export/ExportSection.tsx`, `tests/e2e/export.spec.ts`
- Modify: `src/pages/Settings.tsx` (seção "Exportar"), `package.json` (`fflate`)

**Interfaces:**
- Produces: `toCsv(header: string[], rows: (string | number | null)[][]): string` (BOM + `;` + CRLF); `centsToCsv(cents: number): string`; `fetchAll<T>(page: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>): Promise<T[]>` (páginas de 1000); `exportTransactionsCsv(from: string, to: string): Promise<Blob>`; `exportAllZip(): Promise<Blob>`; `download(blob: Blob, filename: string): void`.

- [ ] **Step 1: testes de `csv.ts`** — começa com `﻿`; separador `;`; linhas com `\r\n`; campo com `;`, `"` ou quebra de linha vai entre aspas com `""`; texto que começa com `=`, `+`, `-`, `@`, tab ou CR ganha `'` na frente (número não); `centsToCsv(123456) === '1234,56'`, `centsToCsv(5) === '0,05'`; `null` vira campo vazio. `exportData.test.ts`: `fetchAll` com páginas de 1000, 1000 e 3 junta 2003 e para; erro em qualquer página rejeita. Run `npm test` — Expected: FAIL.
- [ ] **Step 2: implementar** `csv.ts` e `exportData.ts`. Consultas diretas nas tabelas com `.order(...)` estável e `.range(from, to)`, nome da categoria resolvido no front. Arquivos:
  - `lancamentos.csv`: `data;tipo;categoria;descricao;valor` (tipo "Gasto"/"Entrada"), ordenado por data.
  - ZIP `myfinance-AAAA-MM-DD.zip` com `lancamentos.csv` (tudo), `fixos-e-receitas.csv` (`nome;tipo;forma;categoria;dia;inicio;fim;parcelas`), `valores-dos-fixos.csv` (`nome;a_partir_de;valor`), `ajustes-do-mes.csv` (`nome;mes;valor`), `pagamentos.csv` (`nome;mes;pago_em`), `categorias.csv` (`nome;arquivada`), `orcamentos.csv` (`mes;categoria;teto`). ZIP com `zipSync` do `fflate` via `import()`.
  - CSV do período: `myfinance-lancamentos-<de>-a-<ate>.csv`.
- [ ] **Step 3: `npm test`** — Expected: PASS.
- [ ] **Step 4: `ExportSection`** em Configurações: campos "De" e "Até" (`type="date"`, padrão do dia 1 do mês atual até hoje; "De" depois de "Até" mostra erro no campo), botões "Exportar lançamentos (CSV)" e "Exportar tudo (ZIP)", cada um com `busy` e Alert de erro com "Tentar de novo".
- [ ] **Step 5: e2e `export.spec.ts`** — lança um gasto com descrição `=1+1`, exporta o CSV do mês: arquivo começa com BOM, tem `'=1+1` e o valor com vírgula; "Exportar tudo" baixa um ZIP que, aberto com `unzipSync`, tem os 7 arquivos. Run `npm run test:e2e; npm run build; npm run check:bundle` — Expected: PASS e JS inicial ≤ 170 KB.
- [ ] **Step 6: Commit** `feat(export): transactions csv by period and full zip`

### Task 4: Revisão de acessibilidade e desempenho

**Files:**
- Create: `tests/e2e/a11y.spec.ts`
- Modify: o que o axe apontar

- [ ] **Step 1: `a11y.spec.ts`** — entra pela demonstração (dados cheios) e roda o axe (`wcag2a`, `wcag2aa`) em `/inicio`, `/lancamentos`, `/fixos`, `/receitas`, `/orcamento`, `/categorias`, `/configuracoes`, com tema claro e escuro, no celular e no computador; também o painel Lançar aberto. Confere que os botões do banner e da barra inferior têm ≥ 44 px de altura. Run `npm run test:e2e -- a11y` — Expected: lista o que falha (ou passa).
- [ ] **Step 2: corrigir** cada violação na origem (cor de token, rótulo, papel), sem desligar regra do axe.
- [ ] **Step 3: `npm run test:e2e; npm run lighthouse`** — Expected: PASS, desempenho e acessibilidade ≥ 90.
- [ ] **Step 4: Commit** `fix(a11y): ...` (ou `test(a11y): cover every app page in both themes` se nada falhar)

### Task 5: README, prints e documentação

**Files:**
- Create: `scripts/screenshots.mjs` (`npm run screenshots`), `docs/screenshots/*.webp`, `README.en.md`, `docs/database.md`, `docs/testing.md`, `docs/adr/0008-recurring-amount-versions.md`
- Modify: `README.md`, `docs/security.md` (abuso da demonstração, limites, limpeza, injeção de fórmula no CSV), `docs/architecture.md` (se faltar algo), `src/pages/Privacy.tsx` (demonstração apagada em 24 h; como exportar), `src/pages/Landing.tsx` (um print com `<picture>` claro/escuro, `width`/`height` e `loading="lazy"`)

- [ ] **Step 1: script de prints** — Playwright contra o `npm run dev` local, entra pela demonstração, tira Início e Lançamentos no celular (375×812) e no computador (1280×800), claro e escuro, salva em `docs/screenshots/` como WebP (via `sharp`). Run `npm run screenshots` — Expected: 8 arquivos, cada um < 150 KB.
- [ ] **Step 2: README.md e README.en.md** (seção 16): o que é, prints, link da demonstração (`https://vicentebrenner.com/myfinance/demonstracao`), diagrama de arquitetura em Mermaid, stack, como rodar no Windows/PowerShell, como testar (todos os comandos), decisões principais com links para os ADRs, selos de CI, CodeQL e Deploy.
- [ ] **Step 3: docs** — `database.md` (ER em Mermaid de todas as tabelas, lista de funções com invoker/definer e quem executa), `testing.md` (camadas de teste da seção 13 e comandos), ADR 0008, `security.md` e Privacidade como em Files.
- [ ] **Step 4: `npm run format:check; npm test; npm run test:e2e; npm run build; npm run check:bundle; npm run lighthouse`** — Expected: PASS (o print da página pública não derruba o Lighthouse).
- [ ] **Step 5: Commit** `docs: readme in pt and en, screenshots, database and testing guides`

### Task 6: Produção e v1.0

- [ ] **Step 1:** Ligar "Allow anonymous sign-ins" no painel do Supabase (Authentication → Sign In / Providers). Pedir ao Vicente (configuração de conta).
- [ ] **Step 2:** Push; esperar CI e Deploy verdes (inclui `db push` com `pg_cron`); `npm run test:prod` — Expected: PASS.
- [ ] **Step 3:** Conferir em produção pelo navegador (o Vicente resolve o captcha se aparecer): "Testar sem conta" → Início com dados e banner → "Criar minha conta" sai; na conta do Vicente, Exportar CSV e ZIP baixam e abrem.
- [ ] **Step 4:** `package.json` `version: 1.0.0`, commit `chore(release): v1.0.0`, tag `v1.0.0`, `gh release create v1.0.0` com notas curtas da Fase 1.
