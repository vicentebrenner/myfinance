# MyFinance Fase 1D — Orçamento, Início e primeiro acesso — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A pessoa logada define o teto de gasto por categoria (e copia do mês anterior), abre o Início e vê a sobra do mês com entra e sai, a comparação com o mês anterior, o orçamento por categoria e os vencimentos dos próximos 7 dias; quem acabou de criar a conta passa por 3 passos puláveis. Em produção.

**Architecture:** Tabela `budgets` (seção 9) com RLS. As regras do mês ficam no banco: `month_summary` (R, F, V, G, S, sobra realizada e prevista) e `budget_status` (orçamento, gasto e estado por categoria), ambas `security invoker`, reaproveitando `recurring_month_amount` do 1C. Gravar teto é `set_budget` (upsert do valor) e copiar é `copy_budget`. O Início só mostra o que essas funções devolvem (a diferença com o mês anterior é uma subtração de dois `month_summary`, sem regra nova). O primeiro acesso usa `profiles.onboarding_done`.

**Tech Stack:** React 19, React Router 8, TanStack Query 5, Zod 4, `@supabase/supabase-js` 2, Tailwind 4, Vitest + Testing Library, Playwright, pgTAP, Supabase local.

**Spec:** `docs/superpowers/specs/2026-12-16-myfinance-design.md` (seções 7.1, 7.2, 7.5, 7.11, 7.13, 8, 9, 11, 12 e 13; cenários 6, 10 e o documento `financial-rules.md`). Roteiro: `docs/superpowers/plans/2026-12-17-myfinance-fase-1-roadmap.md`.

## Global Constraints

- Interface em pt-BR. Código, commits (Conventional Commits) e nomes técnicos em inglês.
- Sem PR: commit e push direto na `main` só depois de `npm run lint; npm run typecheck; npm run format:check; npm test; npm run db:test; npm run db:lint; npm run test:api; npm run test:e2e; npm run build; npm run check:bundle` passarem no PC.
- Dinheiro em centavos; teto de orçamento de 0 a 1.000.000.000. Texto → centavos por `parseBRL`/`amountSchema`; exibição por `formatBRL`.
- Meses `date` no dia 1; "hoje" é `today_sp()` no banco e `todaySP()` no front.
- Fase 1 não tem caixinhas nem fechamento: G = S = 0 e Vc é sempre a soma dos lançamentos (as colunas existem para a Fase 2 não mudar a assinatura).
- O front não recalcula sobra nem estado de orçamento (seção 8.10): mostra o que `month_summary` e `budget_status` devolvem.
- Toda tabela nova: RLS `own_rows`, `revoke all from anon, authenticated`, grants por coluna, `user_id default auth.uid()`, trigger `set_updated_at`, pgTAP de isolamento e teste pela API. Funções: `search_path = ''`, execute só para `authenticated`.
- Estado sempre em texto: "Sem orçamento", "Ok", "Atenção", "Passou R$ 40,00". Barras com `<progress>` (CSP `style-src 'self'`, sem estilo inline).
- Toda tela com dados: carregando, vazio, erro com "Tentar de novo" e sem conexão. Alvos ≥ 44 px, rótulos em todo campo. JS inicial até 170 KB gzip.

## Review Focus

1. **Categoria estourada na sobra prevista:** orçamento 500 e gasto 650 entra como 650; orçamento 500 e gasto 200 entra como 500; gasto sem orçamento entra como o gasto. Teste: Task 2, `month_summary.test.sql` (cenário 10).
2. **Lançamento no último dia do mês (31/01 às 23h30 em São Paulo):** conta em janeiro, não em fevereiro. Teste: Task 2 (cenário 6).
3. **Copiar do mês anterior com orçamento já definido no mês:** não sobrescreve o que existe e não traz categoria arquivada. Teste: Task 1, `budgets.test.sql`.
4. **Conta antiga (sem primeiro acesso feito) e conta nova:** as duas veem os 3 passos uma vez; pular tudo leva ao Início e não volta mais. Teste: Task 5 (e2e).
5. **Vencimentos no fim do mês:** hoje 28/01, item que vence 03/02 aparece nos próximos 7 dias. Teste: Task 4, `dueSoon.test.ts`.

---

### Task 1: Tabela `budgets`, `set_budget` e `copy_budget`

**Files:**
- Create: `supabase/migrations/<ts>_budgets.sql`, `supabase/tests/database/budgets.test.sql`, `tests/api/budgets.isolation.test.ts`
- Modify: `supabase/tests/database/delete_my_account.test.sql`, `src/types/database.ts`

**Interfaces:**
- `public.budgets(user_id uuid not null default auth.uid(), category_id uuid not null, month date not null check (dia 1), amount_cents bigint not null check (0..1000000000), created_at, updated_at, primary key (user_id, category_id, month), foreign key (category_id, user_id) references categories(id, user_id))` (sem `on delete`, como `transactions`).
- Grants: `select`, `delete`. Escrita só por funções.
- `set_budget(p_category_id uuid, p_month date, p_amount_cents bigint) returns void`: definer que grava `user_id = auth.uid()` (a FK composta recusa categoria alheia com `23503`); upsert do valor.
- `copy_budget(p_from date, p_to date) returns int`: definer; copia os tetos de `p_from` para `p_to` do próprio usuário, só de categorias ativas, `on conflict do nothing`; devolve quantos criou.

- [ ] **Step 1: pgTAP que falha** (`budgets.test.sql`): RLS ligada; `set_budget` cria e depois atualiza o mesmo teto (1 linha); valor 0 aceito; −1 e mês dia 2 → `23514`; categoria de B → `23503`; A não vê nem apaga tetos de B; `insert`/`update` direto → `42501`; `copy_budget('2027-01-01','2027-02-01')` com 3 tetos em jan (um de categoria arquivada) e 1 já em fev → devolve 1, fev mantém o valor que tinha; `anon` → `42501`.
- [ ] **Step 2:** `delete_my_account.test.sql`: usuário com teto é apagado sem erro e não sobra linha em `budgets`.
- [ ] **Step 3:** `npx supabase test db`. Esperado: FAIL; migration; `npx supabase db reset; npx supabase test db; npx supabase db lint --fail-on error`. Esperado: PASS.
- [ ] **Step 4: API** (`budgets.isolation.test.ts`): B não lê nem apaga tetos de A; `b.rpc('set_budget')` com categoria de A → erro; `b.rpc('copy_budget')` não copia nada de A (devolve 0). `npm run db:types; npm run test:api`. Esperado: PASS.
- [ ] **Step 5:** Commit `feat(db): add budgets with copy from previous month`.

### Task 2: `month_summary`, `budget_status` e `financial-rules.md`

**Files:**
- Create: `supabase/migrations/<ts>_month_summary.sql`, `supabase/tests/database/month_summary.test.sql`, `docs/financial-rules.md`
- Modify: `src/types/database.ts`, `tests/api/budgets.isolation.test.ts`

**Interfaces:**
- `month_summary(p_month date) returns table (income_cents bigint, fixed_cents bigint, variable_cents bigint, saved_cents bigint, withdrawn_cents bigint, realized_cents bigint, forecast_cents bigint)`: invoker, stable, uma linha sempre (zeros sem dados). R = receitas recorrentes do mês + entradas lançadas no mês; F = gastos fixos do mês (valor planejado, pago ou não); V = gastos lançados no mês; G = S = 0; realizada = R − F − V − G + S; prevista = R − F − Σc max(Oc, Vc) − G + S, com c em todas as categorias que têm teto ou gasto no mês.
- `budget_status(p_month date) returns table (category_id uuid, name text, sort_order int, budget_cents bigint, spent_cents bigint, status text)`: invoker, stable. Categorias ativas, mais as arquivadas com teto ou gasto no mês, na ordem das categorias. `budget_cents` nulo sem teto. `status`: `'none'` sem teto; `'over'` se gasto > teto; `'warning'` se gasto > 0 e gasto ≥ 80% do teto; senão `'ok'`.
- `docs/financial-rules.md`: fórmulas da seção 7.1 (com G = S = 0 na Fase 1) e os cenários 1 a 6 e 10 a 12, cada um com dados, valores esperados e o arquivo pgTAP que o prova.

- [ ] **Step 1: pgTAP que falha** (`month_summary.test.sql`), com A em jan/2027: receita 500000, fixo 100000, entrada lançada 20000, gastos lançados Mercado 65000 e Lazer 20000 e Transporte 5000, tetos Mercado 50000 e Lazer 50000: R 520000, F 100000, V 90000, realizada 330000; **cenário 10**: prevista = 520000 − 100000 − (65000 + 50000 + 5000) = 300000; mês sem nada → uma linha de zeros; **cenário 6**: lançamento em `'2027-01-31'` entra em janeiro e não em fevereiro, e `today_sp('2027-02-01 02:30:00+00')` = `'2027-01-31'`; B vê zeros. `budget_status`: Mercado `over` (65000/50000), Lazer `ok` (20000/50000), teto 10000 com gasto 8000 → `warning`, teto 0 sem gasto → `ok`, Transporte `none` com gasto 5000; categoria arquivada sem teto nem gasto não aparece.
- [ ] **Step 2:** `npx supabase test db`. Esperado: FAIL; migration; reset, test e lint. Esperado: PASS.
- [ ] **Step 3: API**: `b.rpc('month_summary')` de B devolve zeros com A tendo dados; `b.rpc('budget_status')` não traz categorias de A. `npm run db:types; npm run test:api`. Esperado: PASS.
- [ ] **Step 4:** Escrever `docs/financial-rules.md`.
- [ ] **Step 5:** Commit `feat(db): add month summary and budget status`.

### Task 3: Tela Orçamento

**Files:**
- Create: `src/features/budget/api.ts`, `src/features/budget/BudgetForm.tsx` (+ `.test.tsx`), `src/pages/Budget.tsx`, `tests/e2e/budget.spec.ts`
- Modify: `src/app/router.tsx` (rota `orcamento`), `src/pages/Settings.tsx` (link "Orçamento"), `src/features/transactions/api.ts` e `src/features/recurring/api.ts` (invalidar `['summary']` e `['budget']`)

**Interfaces:**
- `api.ts`: `BudgetRow` (linha de `budget_status`); `useBudgetStatus(month)` (chave `['budget', userId, month]`); `useMonthSummary(month)` (chave `['summary', userId, month]`, devolve a linha); `useSetBudget()`, `useDeleteBudget()` (`{ categoryId, month }`), `useCopyBudget()` (devolve o número copiado). Mutações invalidam `['budget']` e `['summary']`.
- `budgetStatusText(row): string` em `src/features/budget/statusText.ts`: `'Sem orçamento'`, `'Ok'`, `'Atenção'`, `` `Passou ${formatBRL(spent − budget)}` ``.
- `<BudgetForm row month onDone onRemove? />`: campo "Teto" (aceita 0), Salvar; "Remover" quando já tem teto.
- Tela `/orcamento`: MonthPicker; botão "Copiar do mês anterior" (aviso `"N orçamentos copiados."` ou `"Nada para copiar."`); lista por categoria com nome, "R$ gasto de R$ teto" (ou "R$ gasto"), `<progress>` quando tem teto e o estado em texto; tocar no nome abre o `BudgetForm` num `Dialog`. Remover apaga e mostra "Orçamento removido." com "Desfazer" (chama `set_budget` com o valor antigo).

- [ ] **Step 1:** Testes que falham: `statusText.test.ts` (os 4 textos, com "Passou R$ 150,00"); `BudgetForm.test.tsx` (aceita "0" e chama `set_budget` com 0; "abc" mostra a mensagem de valor; dois cliques mandam um `rpc` só).
- [ ] **Step 2:** `npx vitest run src/features/budget`. Esperado: FAIL; implementar; PASS.
- [ ] **Step 3:** E2E que falha (`budget.spec.ts`, com axe): conta nova → Mais → Orçamento → Mercado teto 500 → "Ok"; lança 650 em Mercado → Orçamento mostra "Passou R$ 150,00"; "Próximo mês" → "Copiar do mês anterior" → "1 orçamentos copiados." e Mercado com teto R$ 500,00; remover → "Orçamento removido." → "Desfazer" volta o teto.
- [ ] **Step 4:** Implementar; `npm test; npm run typecheck; npm run lint; npm run test:e2e`. Esperado: PASS.
- [ ] **Step 5:** Commit `feat(budget): add budget screen with copy from previous month`.

### Task 4: Início

**Files:**
- Create: `src/features/home/dueSoon.ts` (+ `.test.ts`), `src/features/home/Summary.tsx`, `src/features/home/BudgetBars.tsx`, `src/features/home/DueSoon.tsx`, `tests/e2e/home.spec.ts`
- Modify: `src/pages/Home.tsx`, `src/features/recurring/RecurringPage.tsx` (extrair o diálogo de pagar para reuso, se preciso)

**Interfaces:**
- `dueSoon(rows: RecurringStatusRow[], today: string): RecurringStatusRow[]`: gastos não pagos com `due_on <= today + 7 dias` (atrasados sempre entram), por `due_on`. Os `rows` vêm de `recurring_status` do mês de hoje e, se `today + 7` cai no mês seguinte, também do mês seguinte.
- `compareText(current: number, previous: number, label: string, monthName: string): string | null`: `null` se igual; senão `"↑ R$ 120,00 de entradas vs dezembro"` / `"↓ …"`.
- Início, mês em `?mes=` (padrão: atual): título "Olá, Nome"; **mês atual**: "Sobra prevista" (grande), "Entra R$ R · Sai R$ F+V", "Gasto até agora R$ V"; **mês passado**: "Sobra realizada"; **mês futuro**: "Sobra prevista"; linhas de comparação para Entra e Sai com o mês anterior; "Orçamento do mês": só categorias com teto, nome, `<progress>` (rótulo acessível com o nome) e estado em texto, link "Ver orçamento"; vazio: "Nenhum orçamento neste mês." com link; "Vence nos próximos 7 dias" (só no mês atual): nome, "dia 10" ou "atrasado", valor e "Marcar como pago" (mesmo formulário do 1C); vazio: "Nada vence nos próximos 7 dias."
- Lançar, pagar e orçamento invalidam `['summary']`, `['budget']` e `['recurring']`, então o Início atualiza sem recarregar.

- [ ] **Step 1:** Testes que falham: `dueSoon.test.ts` (hoje 2027-01-28: vence 2027-02-03 entra; vence 2027-02-05 não; atrasado de 2027-01-10 entra; pago não; receita não); `compareText` (subiu, desceu, igual → `null`).
- [ ] **Step 2:** `npx vitest run src/features/home`. Esperado: FAIL; implementar; PASS.
- [ ] **Step 3:** E2E que falha (`home.spec.ts`, com axe): conta nova (passa o primeiro acesso pulando) → cadastra receita 5.000, fixo 1.000 Contas sem dia, teto Mercado 500, lança 650 em Mercado → Início mostra "Sobra prevista" "R$ 3.350,00", "Entra R$ 5.000,00 · Sai R$ 1.650,00", Mercado "Passou R$ 150,00" e o fixo em "Vence nos próximos 7 dias" só se vencer em até 7 dias (o teste cria o fixo com o dia de hoje + 1, limitado a 28); "Marcar como pago" tira o item da lista.
- [ ] **Step 4:** Implementar; `npm test; npm run typecheck; npm run lint; npm run test:e2e`. Esperado: PASS.
- [ ] **Step 5:** Commit `feat(home): show month summary, budget and due items`.

### Task 5: Primeiro acesso

**Files:**
- Create: `src/pages/Onboarding.tsx`, `tests/e2e/onboarding.spec.ts`
- Modify: `src/features/profile/useProfile.ts` (`onboarding_done`), `src/pages/Home.tsx` (redireciona), `src/app/router.tsx` (rota `primeiro-acesso` dentro da área logada, fora da casca com navegação), `tests/e2e/helpers.ts` (`signUpConfirmed` pula o primeiro acesso), `src/app/RequireAuth.test.tsx` se o Início mudar o que mostra

**Interfaces:**
- `Profile` ganha `onboarding_done: boolean`. Início com `onboarding_done === false` → `<Navigate to="/primeiro-acesso" replace />`.
- `/primeiro-acesso`, 3 passos com "Passo 1 de 3" e botões "Pular" e "Continuar":
  1. "Quanto você recebe por mês?" — campo "Renda mensal" → `create_recurring_item` receita "Renda", sem fim, a partir do mês atual.
  2. "Quais contas fixas você tem?" — campos opcionais "Internet" (Contas), "Celular" (Contas), "Streaming" (Assinaturas), "Aluguel" (Moradia); cria só os preenchidos, gasto sem fim do mês atual.
  3. "Quanto quer gastar no mercado por mês?" — campo "Orçamento do mercado" → `set_budget` de Mercado no mês atual.
  - Cada passo gera os ids ao abrir (nova tentativa não duplica). O último "Continuar" ou "Pular" grava `onboarding_done = true` e vai para `/inicio`.

- [ ] **Step 1:** E2E que falha (`onboarding.spec.ts`, com axe): conta nova cai em "Passo 1 de 3"; preenche renda 5.000, Internet 99,90 e mercado 600 → Início mostra "Entra R$ 5.000,00"; Fixos mostra Internet; Orçamento mostra Mercado com teto R$ 600,00; sair e entrar de novo vai direto ao Início. Outro teste: "Pular" três vezes → Início e não volta.
- [ ] **Step 2:** Implementar; ajustar `signUpConfirmed`; `npm test; npm run typecheck; npm run lint; npm run test:e2e`. Esperado: PASS.
- [ ] **Step 3:** Commit `feat(onboarding): add three-step first access`.

### Task 6: Produção

- [ ] **Step 1:** Lista completa da Global Constraints; push na `main`; CI e Deploy verdes; esperar o bundle novo na borda; `npm run test:prod`.
- [ ] **Step 2:** No navegador integrado, com o Vicente logado: o primeiro acesso aparece (a conta dele tem `onboarding_done = false`) — pular os 3 passos; Início com os números; teto de teste no Orçamento, copiar para o mês seguinte, remover os dois.
- [ ] **Step 3:** `docs/security.md` com `budgets` e as funções novas. Commit `docs: add 1D tables to the security model`, push.
