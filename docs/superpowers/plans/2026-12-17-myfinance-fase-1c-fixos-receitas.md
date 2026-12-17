# MyFinance Fase 1C — Fixos e receitas — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A pessoa logada cadastra gastos fixos (sem fim, com fim, parcelado) e receitas recorrentes, muda o valor "só este mês" ou "daqui pra frente", marca como pago (com desfazer), encerra, apaga de todos os meses e vê o total comprometido dos próximos 12 meses, em produção.

**Architecture:** Quatro tabelas da seção 9 (`recurring_items`, `recurring_amounts`, `recurring_overrides`, `recurring_payments`) com RLS `own_rows`. Toda escrita com mais de um passo, ou em tabela que a spec protege (`recurring_amounts`, `recurring_overrides`), passa por função SQL `security definer` que confere o dono por `auth.uid()`. As leituras do mês (`recurring_status`) e do compromisso (`recurring_commitments`) são funções `security invoker` que usam um único cálculo de valor do mês (`recurring_month_amount`). No front, uma pasta `features/recurring` serve as duas telas (Fixos e Receitas), que mudam só pelo `kind`.

**Tech Stack:** React 19, React Router 8, TanStack Query 5, Zod 4, `@supabase/supabase-js` 2, Tailwind 4, Vitest + Testing Library, Playwright, pgTAP, Supabase local.

**Spec:** `docs/superpowers/specs/2026-12-16-myfinance-design.md` (seções 7.1, 7.3, 7.11, 8, 9, 11 e 13, cenários 1 a 5 e 12). Roteiro: `docs/superpowers/plans/2026-12-17-myfinance-fase-1-roadmap.md`.

## Global Constraints

- Interface em pt-BR. Código, commits (Conventional Commits) e nomes técnicos em inglês.
- Sem PR: commit e push direto na `main` só depois de `npm run lint; npm run typecheck; npm run format:check; npm test; npm run db:test; npm run db:lint; npm run test:api; npm run test:e2e; npm run build; npm run check:bundle` passarem no PC. O deploy (com `db push`) é automático depois da CI verde.
- Dinheiro em centavos `bigint`: versão de 1 a 1.000.000.000; ajuste "só este mês" de 0 a 1.000.000.000 (0 = férias). Texto → centavos só por `parseBRL`; exibição por `formatBRL`.
- Meses são `date` no dia 1 com `check (extract(day from x) = 1)`. "Hoje" no banco é `(now() at time zone 'America/Sao_Paulo')::date`; no front, `todaySP()`.
- Toda tabela nova: RLS `own_rows` com `(select auth.uid())`, `revoke all from anon, authenticated` e grants por coluna só do que o front escreve direto, `user_id default auth.uid()`, `updated_at` por trigger `set_updated_at`, teste pgTAP de isolamento e teste de isolamento pela API.
- Filhos com FK composta `(item_id, user_id) → recurring_items(id, user_id) on delete cascade`; `recurring_items(category_id, user_id) → categories(id, user_id)` sem `on delete` (padrão `no action`).
- Funções: `search_path = ''`; execute revogado de `public, anon` e concedido a `authenticated`. Funções `security definer` sempre filtram por `user_id = auth.uid()` e lançam `P0002` se o item não é do usuário.
- Marcar como pago **não** cria lançamento; o estado não muda a sobra (seção 8.7).
- Toda tela com dados: carregando, vazio (com chamada para cadastrar), erro com "Tentar de novo" e sem conexão. Estado sempre em texto ("Pago", "Pendente", "Atrasado"), nunca só por cor.
- Alvos de toque ≥ 44 px, foco visível, rótulos em todo campo. CSP sem estilo inline. JS inicial até 170 KB gzip; telas novas sob demanda.

## Review Focus

1. **Vencimento dia 31 em fevereiro e dia 30 em fevereiro bissexto:** vence no último dia (28/02/2027, 29/02/2028). Teste: Task 2, `recurring_status.test.sql` (cenário 4).
2. **"Daqui pra frente" num mês do meio:** os meses anteriores mantêm o valor antigo, inclusive depois de um segundo "daqui pra frente" num mês anterior ao primeiro. Teste: Task 1, `recurring_amounts.test.sql` (cenário 1).
3. **Duplo toque em Salvar ao criar um fixo:** cria um item e uma versão só (id do front + `on conflict do nothing`). Testes: Task 1 (pgTAP e API) e Task 4 (`RecurringForm.test.tsx`).
4. **Marcar como pago com valor diferente e depois desmarcar:** o ajuste do mês fica (é o valor real), só o pagamento sai; "Desfazer" volta o pagamento com a mesma data. Testes: Task 2 e Task 5 (e2e).
5. **Usuário B chamando as funções com o id do item de A:** erro `P0002`, nada muda em A. Testes: Task 1 e Task 2 (pgTAP e API).

---

### Task 1: Tabelas, criar item, valor do mês, encerrar

**Files:**
- Create: `supabase/migrations/<ts>_recurring.sql` (por `npx supabase migration new recurring`)
- Create: `supabase/tests/database/recurring_items.test.sql`, `supabase/tests/database/recurring_amounts.test.sql`, `tests/api/recurring.isolation.test.ts`
- Modify: `src/types/database.ts` (por `npm run db:types`)

**Interfaces:**
- Consumes: `categories(id, user_id)`, `set_updated_at()`.
- Produces as quatro tabelas da seção 9, com `id uuid primary key` sem default em `recurring_items` (vem do front), `id default gen_random_uuid()` em `recurring_amounts`, `user_id default auth.uid()` em todas, e os `check` da seção 9 (incluindo `char_length(btrim(name)) between 1 and 60` e `end_month <= start_month + make_interval(months => installments_total - 1)` no parcelado). `recurring_payments` só aceita item `kind = 'expense'` (garantido por `mark_paid`, Task 2).
- Grants de `authenticated`: `recurring_items`: `select`, `delete`, `update (name, category_id, due_day)`; `recurring_amounts` e `recurring_overrides`: `select`; `recurring_payments`: `select`, `delete`.
- `create_recurring_item(p_id uuid, p_kind text, p_schedule text, p_name text, p_category_id uuid, p_due_day smallint, p_start_month date, p_end_month date, p_installments_total smallint, p_amount_cents bigint) returns void`: definer. Se `p_id` já existe, não faz nada. No parcelado, ignora `p_end_month` e grava `start + total − 1`. Grava a primeira versão com `effective_month = p_start_month`. Categoria de outro usuário → `23503`.
- `recurring_month_amount(p_item uuid, p_month date) returns bigint`: invoker, stable, sql. Ajuste do mês, senão versão mais recente com `effective_month <= p_month`; `null` se o mês está fora de `start_month..end_month`.
- `set_recurring_amount(p_item uuid, p_month date, p_amount_cents bigint, p_scope text) returns void`: definer. `p_scope` em `'this_month' | 'from_now'`, senão `22023`; mês fora do período do item → `22023`. `this_month`: upsert do ajuste (aceita 0). `from_now`: parcelado → `22023`; valor < 1 → `23514`; upsert da versão em `p_month`, apaga versões com `effective_month > p_month` e o ajuste de `p_month`.
- `end_recurring_item(p_item uuid, p_last_month date) returns void`: definer. `p_last_month < start_month` → `22023`; parcelado com `p_last_month` depois do fim → `22023`; grava `end_month = p_last_month`.

- [ ] **Step 1: pgTAP que falha** (`recurring_items.test.sql`): RLS ligada nas 4 tabelas; A cria sem fim, com fim e parcelado 10x de 2027-01 (fim 2027-10); mesmo `p_id` duas vezes → 1 item e 1 versão; gasto sem categoria, receita com categoria, receita parcelada, fixed_term sem fim, nome `'  '`, `due_day` 32, mês dia 2, valor 0 → `23514`; categoria de B → `23503`; A não vê nem apaga os de B; `update set user_id`/`start_month` → `42501`; `insert` direto em `recurring_amounts`/`recurring_overrides` → `42501`; B chamando `set_recurring_amount`/`end_recurring_item` com item de A → `P0002`; `anon` → `42501`; **cenário 12**: apagar o item apaga versões, ajustes e pagamentos; encerrar sem fim em 2027-03 faz `recurring_month_amount` de 2027-03 ter valor e 2027-04 ser `null`, sem mudar 2027-01.
- [ ] **Step 2: pgTAP que falha** (`recurring_amounts.test.sql`): **cenário 1**: sem fim de 10000 desde 2027-01; `from_now` 12000 em 2027-04 → jan..mar 10000, abr+ 12000; depois `from_now` 11000 em 2027-02 → jan 10000, fev+ 11000 (a de abril sai); **cenário 2**: `this_month` 0 em 2027-07 → jul 0, ago 11000; `from_now` em parcelado → `22023`; `this_month` em parcelado aceito; mês antes do início → `22023`; escopo `'x'` → `22023`; `from_now` com 0 → `23514`; **cenário 3 (fim)**: parcelado 10x de 2027-01 tem valor em 2027-10 e `null` em 2027-11; encerrar em 2027-06 (quitado antes) → `null` em 2027-07; encerrar em 2027-11 → `22023`.
- [ ] **Step 3:** `npx supabase test db`. Esperado: FAIL.
- [ ] **Step 4:** Migration conforme Interfaces.
- [ ] **Step 5:** `npx supabase db reset; npx supabase test db; npx supabase db lint --fail-on error`. Esperado: PASS.
- [ ] **Step 6: API** (`recurring.isolation.test.ts`): `rpc('create_recurring_item')` duas vezes com o mesmo id → 1 item; B não lê os itens/versões/ajustes de A (`[]`); B não renomeia nem apaga o de A; B com `rpc('set_recurring_amount'|'end_recurring_item')` no item de A → erro e A sem mudança; B não cria item com a categoria de A. `npm run db:types; npm run test:api`. Esperado: PASS.
- [ ] **Step 7:** Commit `feat(db): add recurring items with amount versions`.

### Task 2: Pagamentos, estado do mês e compromisso

**Files:**
- Create: `supabase/migrations/<ts>_recurring_status.sql`, `supabase/tests/database/recurring_status.test.sql`
- Modify: `supabase/tests/database/delete_my_account.test.sql`, `tests/api/recurring.isolation.test.ts`, `src/types/database.ts`

**Interfaces:**
- Consumes: Task 1.
- `today_sp(p_now timestamptz default now()) returns date`: stable, `(p_now at time zone 'America/Sao_Paulo')::date`.
- `mark_paid(p_item uuid, p_month date, p_paid_on date, p_amount_cents bigint default null) returns void`: definer. Item de receita ou mês fora do período → `22023`. Upsert do pagamento (`on conflict (item_id, month) do update set paid_on`). Se `p_amount_cents` não é `null` e é diferente de `recurring_month_amount`, grava o ajuste "só este mês". Desmarcar é `delete` direto em `recurring_payments`.
- `recurring_status(p_month date, p_today date default null) returns table (id uuid, kind text, schedule text, name text, category_id uuid, due_day smallint, start_month date, end_month date, installments_total smallint, amount_cents bigint, due_on date, installment_number int, status text, paid_on date)`: invoker, stable. Itens que valem em `p_month`, por nome. `due_on` = `make_date(ano, mês, least(due_day, último dia))`, ou o último dia sem `due_day`. `installment_number` = meses desde o início + 1 (só parcelado). `status` só para gasto: `'paid'` com pagamento; `'late'` se `due_on < coalesce(p_today, today_sp())`; senão `'pending'`; receita → `null`.
- `recurring_commitments(p_month date) returns table (id uuid, name text, total_cents bigint, end_month date)`: invoker, stable. Para cada gasto que vale em algum mês de `p_month .. p_month + 11`, a soma de `recurring_month_amount` nesses 12 meses; `end_month` do item (`null` = sem fim). Ordem: `end_month nulls last, name`.

- [ ] **Step 1: pgTAP que falha** (`recurring_status.test.sql`): **cenário 3**: parcelado 10x de 2027-01 em 2027-03 → `installment_number` 3, `end_month` 2027-10; **cenário 4**: `due_day` 31 → `due_on` 2027-02-28 e 2028-02-29; sem `due_day` → último dia; **cenário 5**: `today_sp('2027-02-10 02:59-00')` = 2027-02-09 e `today_sp('2027-02-10 03:00-00')` = 2027-02-10; item com vencimento 2027-02-09: `p_today` 2027-02-09 → `pending`, 2027-02-10 → `late`; `mark_paid` → `paid` com `paid_on`; `mark_paid` com valor diferente → `amount_cents` novo e ajuste gravado; com o mesmo valor → sem ajuste; `mark_paid` em receita → `22023`; B com item de A → `P0002`; receita tem `status` `null`; item encerrado em 2027-03 não aparece em 2027-04; `recurring_commitments('2027-01-01')` com sem fim 10000 + parcelado 10x de 5000 → 120000 e 50000, parcelado com `end_month` 2027-10; B não vê nada de A em `recurring_status`.
- [ ] **Step 2:** Em `delete_my_account.test.sql` (aumentar o `plan`): usuário com item, versão, ajuste e pagamento é apagado sem erro e não sobram linhas dele nas 4 tabelas.
- [ ] **Step 3:** `npx supabase test db`. Esperado: FAIL.
- [ ] **Step 4:** Migration conforme Interfaces.
- [ ] **Step 5:** `npx supabase db reset; npx supabase test db; npx supabase db lint --fail-on error`. Esperado: PASS.
- [ ] **Step 6: API**: B não apaga o pagamento de A; `b.rpc('mark_paid')` no item de A → erro; `b.rpc('recurring_status')` → `[]`. `npm run db:types; npm run test:api`. Esperado: PASS.
- [ ] **Step 7:** Commit `feat(db): add recurring payments, monthly status and commitments`.

### Task 3: Dados do front — esquema e chamadas

**Files:**
- Create: `src/features/recurring/schema.ts` (+ `.test.ts`), `src/features/recurring/api.ts`
- Modify: `src/lib/dates.ts` (+ teste)

**Interfaces:**
- `formatDayMonth(date: string): string` (`'2027-02-09'` → `'09/02'`) em `dates.ts`, se ainda não existir equivalente; `monthInputToMonth('2027-03')` → `'2027-03-01'` e `monthToMonthInput('2027-03-01')` → `'2027-03'`.
- `recurringCreateSchema` (Zod) do formulário: `{ kind, schedule: 'open_ended' | 'fixed_term' | 'installment', name, category_id, amount, due_day: string, start_month: 'YYYY-MM', end_month: 'YYYY-MM' | '', installments: string }` → argumentos de `create_recurring_item` (`p_*`). Mensagens: nome `'Use de 1 a 60 caracteres.'`; valor `'Digite um valor entre R$ 0,01 e R$ 10.000.000,00.'`; categoria `'Escolha uma categoria.'`; dia `'Use um dia de 1 a 31.'` (vazio = `null`); fim antes do início `'O fim não pode ser antes do início.'`; parcelas `'Use de 2 a 120 parcelas.'`. Receita sai com categoria `null`; receita parcelada é recusada.
- `amountSchema(allowZero: boolean)` para os ajustes (0 permitido em "só este mês").
- `api.ts`: `RecurringStatusRow` (linha de `recurring_status`); `useRecurringStatus(month)` (chave `['recurring', month]`); `useCommitments(month)` (chave `['commitments', month]`); `useCreateRecurring()`, `useUpdateRecurring()` (update de `name, category_id, due_day`), `useSetRecurringAmount()`, `useEndRecurring()`, `useDeleteRecurring()`, `useMarkPaid()`, `useUnmarkPaid()` (devolve `paid_on` apagado para o desfazer). Todos invalidam `['recurring']` e `['commitments']`.

- [ ] **Step 1:** Testes que falham (`schema.test.ts`, `dates.test.ts`): parcelado 10x de "2027-01" sai com `p_installments_total 10` e `p_end_month null`; com fim antes do início dá a mensagem; dia "" → `null`, "32" → mensagem; receita com categoria sai `null`; receita parcelada é recusada; `amountSchema(true)` aceita "0", `amountSchema(false)` recusa; conversões de mês.
- [ ] **Step 2:** `npx vitest run src/features/recurring src/lib`. Esperado: FAIL; implementar; PASS.
- [ ] **Step 3:** `npm test; npm run typecheck; npm run lint`. Esperado: PASS.
- [ ] **Step 4:** Commit `feat(recurring): add form schema and data hooks`.

### Task 4: Tela Fixos — cadastrar e listar

**Files:**
- Create: `src/features/recurring/RecurringForm.tsx` (+ `.test.tsx`), `src/features/recurring/RecurringDialog.tsx`, `src/features/recurring/RecurringPage.tsx`, `src/pages/Fixed.tsx`, `tests/e2e/recurring.spec.ts`
- Modify: `src/app/router.tsx` (rota `fixos`, lazy), `src/app/layouts/AppLayout.tsx` (Fixos entre "+" e Mais)

**Interfaces:**
- Consumes: Task 3; `QueryStatus`, `MonthPicker`, `useToast`, `errorMessage`, `useCategories`.
- `<RecurringForm kind month onDone />` (cadastro): `id` por `useState(crypto.randomUUID())`, trava de envio por ref (igual a `TransactionForm`). Campos: Nome, Valor, Categoria (só gasto, rádios como no Lançar), Dia de vencimento, Tipo ("Sem fim", "Com fim", "Parcelado"; parcelado só em gasto), Mês de início (`type="month"`, padrão o mês da tela), Mês de fim (com fim) ou Parcelas (parcelado). Erro mostra `errorMessage` e mantém os valores.
- `<RecurringPage kind="expense" | "income" />`: mês em `?mes=YYYY-MM`; título "Gastos fixos" / "Receitas"; total do mês ("Total do mês R$ …"); gastos agrupados por categoria (ordem das categorias); linha com nome, valor, "dia 10" ou "fim do mês", "parcela 3 de 10" e estado em texto; botão "Novo fixo" / "Nova receita". Vazio: "Nenhum gasto fixo neste mês." / "Nenhuma receita neste mês." com o botão de cadastro.
- Rota `fixos` → `Fixed` (`<RecurringPage kind="expense" />`).

- [ ] **Step 1:** `RecurringForm.test.tsx` que falha (Supabase simulado): dois cliques em Salvar mandam um `rpc('create_recurring_item')` só; erro de rede mostra "Sem conexão. Tente de novo." e a nova tentativa usa o mesmo `p_id`; em receita, "Parcelado" e categorias não aparecem.
- [ ] **Step 2:** `npx vitest run src/features/recurring`. Esperado: FAIL; implementar; PASS.
- [ ] **Step 3:** E2E que falha (`recurring.spec.ts`, com axe): conta nova → Fixos → vazio → "Novo fixo" "Internet" 99,90 Contas dia 10 sem fim → aparece com "R$ 99,90", "dia 10" e estado; parcelado "Notebook" 300,00 em 10x → "parcela 1 de 10"; "Próximo mês" duas vezes → "parcela 3 de 10".
- [ ] **Step 4:** Implementar a tela, a rota e o item de navegação.
- [ ] **Step 5:** `npm test; npm run typecheck; npm run lint; npm run test:e2e`. Esperado: PASS.
- [ ] **Step 6:** Commit `feat(recurring): add fixed expenses screen`.

### Task 5: Marcar como pago e total comprometido

**Files:**
- Create: `src/features/recurring/MarkPaidDialog.tsx`, `src/features/recurring/Commitments.tsx`
- Modify: `src/features/recurring/RecurringPage.tsx`, `tests/e2e/recurring.spec.ts`

**Interfaces:**
- Consumes: `useMarkPaid`, `useUnmarkPaid`, `useCommitments` (Task 3).
- Linha de gasto não pago: botão "Marcar como pago" (`aria-label` com o nome) abre `<MarkPaidDialog>`: "Data do pagamento" (padrão `todaySP()`) e "Valor pago" (preenchido com o valor do mês; se mudar, aviso "Vira o valor deste mês."); Confirmar chama `mark_paid` com o valor só se mudou.
- Linha paga: "Pago em 05/01" e botão "Desmarcar" → apaga e mostra o aviso "Pagamento desmarcado." com "Desfazer" (6 s), que chama `mark_paid` com o mesmo `paid_on` e sem valor.
- Estados em texto: "Pago em dd/mm", "Pendente", "Atrasado".
- `<Commitments month />` só em Fixos: "Comprometido nos próximos 12 meses" com o total e uma linha por item: nome, valor, "termina em Outubro de 2027" ou "sem fim".

- [ ] **Step 1:** E2E que falha: marca "Internet" como pago com 89,90 → "Pago em …" e valor R$ 89,90; desmarca → "Pagamento desmarcado." → "Desfazer" → volta "Pago em …"; total comprometido mostra a soma e "termina em" do parcelado.
- [ ] **Step 2:** Implementar.
- [ ] **Step 3:** `npm test; npm run typecheck; npm run lint; npm run test:e2e`. Esperado: PASS.
- [ ] **Step 4:** Commit `feat(recurring): mark as paid and show commitments`.

### Task 6: Editar, encerrar, apagar e tela Receitas

**Files:**
- Create: `src/features/recurring/EditRecurringForm.tsx`, `src/pages/Incomes.tsx`
- Modify: `src/features/recurring/RecurringDialog.tsx`, `src/features/recurring/RecurringPage.tsx`, `src/app/router.tsx` (rota `receitas`), `src/pages/Settings.tsx` (link "Receitas"), `tests/e2e/recurring.spec.ts`

**Interfaces:**
- Tocar no nome do item abre a edição: Nome, Categoria (só gasto; aviso "Muda a categoria em todos os meses, inclusive os passados."), Dia de vencimento, Valor. Se o valor mudou, pergunta obrigatória "Mudar o valor" com "Só este mês" e "Daqui pra frente" (parcelado só tem "Só este mês"), com o mês da tela. Salvar faz o `update` de identificação e, se o valor mudou, `set_recurring_amount`.
- "Encerrar": escolhe o último mês (padrão: mês da tela) e chama `end_recurring_item`; aviso "Item encerrado."; parcelado encerrado antes do fim mostra "quitado antecipadamente" no mês do fim.
- "Apagar": `<dialog>` de confirmação com o texto "Apagar de todos os meses? Os meses passados vão mudar." e botões "Cancelar" / "Apagar de todos os meses"; sem desfazer.
- Rota `receitas` → `Incomes` (`<RecurringPage kind="income" />`); link "Receitas" em Mais.

- [ ] **Step 1:** E2E que falha: **fixo com daqui pra frente** (seção 13): "Internet" 99,90 desde o mês atual; no próximo mês muda para 109,90 "Daqui pra frente" → próximo mês R$ 109,90, mês atual continua R$ 99,90; "Só este mês" 0 no mês seguinte → R$ 0,00 só nele; encerrar no próximo mês → some dois meses à frente; apagar com confirmação → some do mês atual; Receitas: cadastra "Salário" 5.000,00 → aparece sem estado de pagamento.
- [ ] **Step 2:** Implementar.
- [ ] **Step 3:** `npm test; npm run typecheck; npm run lint; npm run test:e2e`. Esperado: PASS.
- [ ] **Step 4:** Commit `feat(recurring): edit, end and delete items and add incomes screen`.

### Task 7: Produção

- [ ] **Step 1:** Rodar a lista completa da Global Constraints; push na `main`; acompanhar CI e Deploy até verde. `npm run test:prod`. Esperado: PASS.
- [ ] **Step 2:** No navegador integrado, com o Vicente logado: criar um fixo de teste, marcar como pago, desmarcar e desfazer, mudar o valor "daqui pra frente", ver o total comprometido, criar uma receita; apagar tudo o que foi criado de teste.
- [ ] **Step 3:** `docs/security.md`: incluir as 4 tabelas e as funções novas. Commit `docs: add 1C tables to the security model`, push.
