# MyFinance Fase 1B — Lançamentos e categorias — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A pessoa logada lança um gasto ou uma entrada em poucos toques, vê os lançamentos do mês com pesquisa, filtros, ordenação e "Carregar mais", edita, apaga com "Desfazer" e gerencia as categorias, em produção.

**Architecture:** Duas tabelas novas (`categories`, `transactions`) com RLS `own_rows`, grants por coluna e `user_id default auth.uid()`. As categorias padrão nascem no cadastro (mesmo trigger do perfil) e as contas que já existem recebem as delas na migration. A lista vem de uma função SQL `list_transactions` (security invoker) com paginação por cursor; reordenar categorias é a função `reorder_categories`. No front, o painel Lançar é um `<dialog>` aberto pelo "+" da navegação; o "Desfazer" é um aviso da casca logada.

**Tech Stack:** React 19, React Router 8, TanStack Query 5 (`useInfiniteQuery`), Zod 4, `@supabase/supabase-js` 2, Tailwind 4, Vitest + Testing Library, Playwright, pgTAP, Supabase local.

**Spec:** `docs/superpowers/specs/2026-12-16-myfinance-design.md` (seções 7.4, 7.10, 7.11, 8, 9, 11, 12 e 13). Roteiro: `docs/superpowers/plans/2026-12-17-myfinance-fase-1-roadmap.md`.

## Global Constraints

- Interface em pt-BR. Código, commits (Conventional Commits) e nomes técnicos em inglês.
- Sem PR: commit e push direto na `main` só depois de `npm run lint; npm run typecheck; npm run format:check; npm test; npm run db:test; npm run db:lint; npm run test:api; npm run test:e2e; npm run build; npm run check:bundle` passarem no PC. O deploy (com `db push`) é automático depois da CI verde: migration só sobe testada no pgTAP local.
- Dinheiro em centavos `bigint`, de 1 a 1.000.000.000 (R$ 10.000.000,00). Texto → centavos só por `parseBRL`; exibição por `formatBRL` (`src/lib/money.ts`). Nunca `parseFloat`.
- Datas `date` no dia de São Paulo; padrão do formulário é `todaySP()` (`src/lib/dates.ts`).
- Toda tabela nova: RLS `own_rows` com `(select auth.uid())`, `revoke all from anon`, grants por coluna para `authenticated`, `updated_at` por trigger `set_updated_at`, teste pgTAP de isolamento e teste de isolamento pela API.
- Filhos com chave estrangeira composta `(category_id, user_id) → categories(id, user_id)`, sem `on delete restrict` (o padrão `no action` deixa a exclusão da conta apagar tudo em cascata).
- Toda tela com dados: carregando (esqueleto), vazio (com chamada para cadastrar), erro com "Tentar de novo" e sem conexão.
- O estado nunca só pela cor: gasto e entrada aparecem com sinal e palavra ("−R$ 50,00", "+R$ 1.000,00").
- Alvos de toque ≥ 44 px, foco visível, rótulos em todo campo. CSP sem `'unsafe-inline'`, sem estilo inline.
- JS inicial até 170 KB gzip (`npm run check:bundle`); telas novas carregadas sob demanda.
- Categorias padrão, nesta ordem: Assinaturas, Contas, Impostos, Educação, Lazer, Moradia, Mercado, Alimentação, Saúde, Transporte, Outros.

## Review Focus

1. **Duplo toque em Salvar, ou tentar de novo depois de cair a internet:** sai um lançamento só, porque o `id` nasce quando o painel abre e o banco ignora o repetido. Testes: Task 2 (pgTAP cenário 11 e API) e Task 4 (`TransactionForm.test.tsx` "retry after a network error reuses the same id").
2. **Pesquisa com `%`, `_` ou `\` ("50%"):** acha o texto literal, não tudo. Teste: Task 2, `list_transactions.test.sql`.
3. **Editar um lançamento antigo cuja categoria foi arquivada:** o formulário mostra essa categoria e salvar mantém; lançamento novo não oferece categoria arquivada. Teste: Task 4, `TransactionForm.test.tsx`.
4. **Sem internet:** a lista mostra "Sem conexão" (consulta pausada), não um esqueleto eterno; Salvar mostra "Sem conexão. Tente de novo." sem perder o que foi digitado. Testes: Task 3 (`QueryStatus.test.tsx`) e Task 4.
5. **Excluir a conta com categorias e lançamentos:** apaga tudo, sem erro de chave estrangeira. Teste: Task 2, `delete_my_account.test.sql`.

---

### Task 1: Tabela `categories`, categorias padrão e `reorder_categories`

**Files:**
- Create: `supabase/migrations/<ts>_categories.sql` (por `npx supabase migration new categories`)
- Create: `supabase/tests/database/categories.test.sql`, `tests/api/categories.isolation.test.ts`
- Modify: `src/types/database.ts` (por `npm run db:types`)

**Interfaces:**
- Produces: `public.categories(id uuid pk default gen_random_uuid(), user_id uuid not null default auth.uid() references auth.users on delete cascade, name text not null check (char_length(btrim(name)) between 1 and 40), sort_order int not null, archived_at timestamptz, created_at, updated_at, unique (id, user_id))`; índice único parcial `(user_id, lower(name)) where archived_at is null`.
- Grants de `authenticated`: `select`, `insert (id, name, sort_order)`, `update (name, sort_order, archived_at)`. Sem `delete` (categoria só é arquivada).
- `public.seed_default_categories(p_user uuid) returns void`: security definer, `search_path ''`, execute revogado de `public, anon, authenticated`; insere as 11 padrão com `sort_order` 1..11 e não faz nada se o usuário já tem alguma categoria.
- `handle_new_user()` passa a chamar `seed_default_categories(new.id)` depois de criar o perfil (mantendo a regra do nome da migration `20261217165811`).
- A migration roda `seed_default_categories` para cada usuário de `auth.users` que ainda não tem categorias.
- `public.reorder_categories(p_ids uuid[]) returns void`: security invoker, `search_path ''`; `sort_order = array_position(p_ids, id)` para os ids do usuário; ids de outro usuário são ignorados pela RLS. Execute só para `authenticated`.

- [ ] **Step 1: pgTAP que falha** (`categories.test.sql`): usuário novo tem 11 categorias com os nomes e a ordem da Global Constraints; `seed_default_categories` chamada de novo não duplica; RLS ligada; A vê só as suas; A não atualiza nem vê as de B; `insert` como A sem `user_id` grava `user_id` de A; nome repetido ativo (`'mercado'` vs `'Mercado'`) lança `23505`; nome igual a uma arquivada é aceito; nome `'   '` e com 41 caracteres lança `23514`; `update set user_id`/`created_at` lança `42501`; `delete` lança `42501`; `reorder_categories(array[c3, c1])` deixa c3 com 1 e c1 com 2 e não mexe nas de B quando A passa ids de B; `anon` lança `42501`.
- [ ] **Step 2:** `npx supabase test db`. Esperado: FAIL (tabela não existe).
- [ ] **Step 3:** Migration conforme Interfaces (trigger `categories_set_updated_at`, política `own_rows`, grants, funções, `handle_new_user` atualizada, backfill).
- [ ] **Step 4:** `npx supabase db reset; npx supabase test db; npx supabase db lint --fail-on error`. Esperado: PASS e lint limpo.
- [ ] **Step 5: API que falha e passa** (`categories.isolation.test.ts`): B não lê, não renomeia e não arquiva categorias de A (dados `[]`, sem erro); `b.rpc('reorder_categories', { p_ids: [idDeA] })` não muda o `sort_order` de A; A tem 11 categorias logo depois do cadastro. `npm run db:types; npm run test:api`. Esperado: PASS.
- [ ] **Step 6:** Commit `feat(db): add categories with defaults and reordering`.

### Task 2: Tabela `transactions` e `list_transactions`

**Files:**
- Create: `supabase/migrations/<ts>_transactions.sql`
- Create: `supabase/tests/database/transactions.test.sql`, `supabase/tests/database/list_transactions.test.sql`, `tests/api/transactions.isolation.test.ts`
- Modify: `supabase/tests/database/delete_my_account.test.sql`, `src/types/database.ts`

**Interfaces:**
- Consumes: `categories(id, user_id)` (Task 1).
- Produces: `public.transactions` da seção 9 (`id uuid pk` sem default, `user_id default auth.uid()`, `kind`, `amount_cents bigint check between 1 and 1000000000`, `category_id`, `occurred_on date`, `description text check (char_length(description) <= 140)`, `created_at`, `updated_at`, FK composta, `check ((kind = 'expense') = (category_id is not null))`) e os dois índices da seção 9.
- Grants de `authenticated`: `select`, `insert (id, kind, amount_cents, category_id, occurred_on, description)`, `update (kind, amount_cents, category_id, occurred_on, description)`, `delete`.
- `public.list_transactions(p_from date, p_to date, p_kind text default null, p_category_id uuid default null, p_search text default null, p_sort text default 'date_desc', p_after_date date default null, p_after_amount bigint default null, p_after_id uuid default null, p_limit int default 50) returns setof public.transactions`: security invoker, stable, `search_path ''`. Período inclusivo nos dois lados. `p_sort` em `date_desc | date_asc | amount_desc | amount_asc`, senão erro `22023`. Ordem por `(occurred_on, id)` ou `(amount_cents, id)`, os dois no mesmo sentido; o cursor (`p_after_*` = última linha da página anterior) compara a tupla. Pesquisa por `ilike` na descrição, com `%`, `_` e `\` escapados. `p_limit` limitado a 100. Execute só para `authenticated`.

- [ ] **Step 1: pgTAP que falha** (`transactions.test.sql`): valor 0 e 1.000.000.001 lançam `23514`; gasto sem categoria e entrada com categoria lançam `23514`; descrição de 141 lança `23514`; A não lança com categoria de B (`23503`); A não vê, não edita e não apaga lançamentos de B; `update set user_id` lança `42501`; **cenário 11**: `insert ... on conflict (id) do nothing` duas vezes com o mesmo `id` deixa 1 linha; `anon` lança `42501`.
- [ ] **Step 2: pgTAP que falha** (`list_transactions.test.sql`), com 5 lançamentos de A em jan/2027 (um em 31/01) e 1 em fev, e 1 de B: período de janeiro devolve os 5 (inclui 31/01, exclui fev e o de B); `date_desc` com `p_limit 2` e cursor da 2ª linha devolve a 3ª e 4ª, sem repetir; mesmo dia desempata por `id`; `amount_asc` em ordem crescente; filtros `p_kind` e `p_category_id`; `p_search '50%'` acha "pizza 50%" e não "pizza 500"; `p_search 'a_b'` não acha "axb"; `p_sort 'x'` lança `22023`; `p_limit 1000` devolve no máximo 100.
- [ ] **Step 3:** Em `delete_my_account.test.sql` (aumentar o `plan`): usuário com categoria usada em lançamento chama `delete_my_account()` sem erro e não sobram linhas dele em `categories` e `transactions`.
- [ ] **Step 4:** `npx supabase test db`. Esperado: FAIL.
- [ ] **Step 5:** Migration conforme Interfaces.
- [ ] **Step 6:** `npx supabase db reset; npx supabase test db; npx supabase db lint --fail-on error`. Esperado: PASS.
- [ ] **Step 7: API** (`transactions.isolation.test.ts`): `upsert(row, { onConflict: 'id', ignoreDuplicates: true })` duas vezes com o mesmo `id` → 1 linha; B não lê, edita nem apaga o de A; B com `upsert` do `id` de A não muda o de A; B não lança com `category_id` de A (erro); `b.rpc('list_transactions', ...)` não devolve linhas de A. `npm run db:types; npm run test:api`. Esperado: PASS.
- [ ] **Step 8:** Commit `feat(db): add transactions with cursor listing`.

### Task 3: Base do front — erros, estados de consulta, aviso com Desfazer, navegação

**Files:**
- Create: `src/lib/errors.ts` (+ `.test.ts`), `src/components/QueryStatus.tsx` (+ `.test.tsx`), `src/components/Toast.tsx` (+ `.test.tsx`), `src/components/MonthPicker.tsx` (+ `.test.tsx`)
- Modify: `src/app/queryClient.ts`, `src/lib/dates.ts` (+ teste), `src/app/layouts/AppLayout.tsx`

**Interfaces:**
- `errorMessage(error: unknown): string`: `TypeError` ou `AuthRetryableFetchError` → `'Sem conexão. Tente de novo.'`; `code '23505'` → `'Já existe uma categoria com esse nome.'`; outros → `authErrorMessage(error)`.
- `<QueryStatus query={UseQueryResult | UseInfiniteQueryResult} empty?: ReactNode>{children}</QueryStatus>`: pendente → esqueleto `aria-busy`; `fetchStatus === 'paused'` sem dados → `Alert` "Sem conexão. Tente de novo." com "Tentar de novo"; erro → `Alert` com `errorMessage` e "Tentar de novo" (chama `refetch`); sucesso → `children`.
- `queryClient`: `mutations: { networkMode: 'always' }` (a falha de rede volta como erro na hora, para o usuário tentar de novo com o mesmo `id`).
- `ToastProvider` e `useToast(): { show(message: string, action?: { label: string; onAction(): void }): void }`; aviso em `role="status"`, some em 6 s (`TOAST_MS = 6000`); um aviso novo substitui o anterior.
- `formatMonth(month: string): string` em `dates.ts`: `'2027-01-01'` → `'Janeiro de 2027'`. `lastDayOf(month: string): string`: `'2027-02-01'` → `'2027-02-28'`.
- `<MonthPicker month={string} onChange={(month: string) => void} />`: "‹" e "›" com `aria-label` "Mês anterior" / "Próximo mês" e o título do mês.
- `AppLayout`: navegação Início · Lançamentos (`/lancamentos`) · botão "+" (`aria-label="Lançar"`, abre o painel da Task 4) · Mais; envolve o `Outlet` com `ToastProvider`.

- [ ] **Step 1:** Testes que falham: `errors.test.ts` (três mapeamentos acima); `QueryStatus.test.tsx` (pausada sem dados mostra "Sem conexão" e "Tentar de novo" chama `refetch`; erro mostra a mensagem; sucesso mostra os filhos); `Toast.test.tsx` (com fake timers: aparece, "Desfazer" chama a ação e fecha, some depois de 6000 ms); `MonthPicker.test.tsx` (avança de dezembro para janeiro do ano seguinte); `dates.test.ts` (`formatMonth`, `lastDayOf` em fevereiro de 2028 = 29).
- [ ] **Step 2:** `npx vitest run src/lib src/components`. Esperado: FAIL.
- [ ] **Step 3:** Implementar conforme Interfaces (o "+" nesta task só existe; abrir o painel entra na Task 4).
- [ ] **Step 4:** `npm test; npm run typecheck; npm run lint`. Esperado: PASS.
- [ ] **Step 5:** Commit `feat(ui): add query states, undo toast and month picker`.

### Task 4: Painel Lançar e categorias no formulário

**Files:**
- Create: `src/features/transactions/schema.ts` (+ `.test.ts`), `src/features/transactions/api.ts`, `src/features/transactions/TransactionForm.tsx` (+ `.test.tsx`), `src/features/transactions/LaunchDialog.tsx`, `src/features/categories/api.ts`, `tests/e2e/transactions.spec.ts`
- Modify: `src/app/layouts/AppLayout.tsx`

**Interfaces:**
- Consumes: tabelas das Tasks 1 e 2; `errorMessage`, `useToast` (Task 3).
- `transactionSchema` (Zod) do formulário: `{ kind: 'expense' | 'income', amount: string, category_id: string | null, occurred_on: string, description: string }` → `{ kind, amount_cents, category_id, occurred_on, description: string | null }`. Mensagens: valor inválido `'Digite um valor entre R$ 0,01 e R$ 10.000.000,00.'`; gasto sem categoria `'Escolha uma categoria.'`; data inválida `'Data inválida.'`; descrição `'Use até 140 caracteres.'`. Entrada sempre sai com `category_id: null`; descrição vazia vira `null`.
- `categories/api.ts`: `useCategories()` → `Category[]` (`id, name, sort_order, archived_at`), ordenadas por `sort_order`, chave `['categories']`; `useRecentCategoryIds()` → até 3 ids distintos dos últimos 20 gastos por `created_at desc`, chave `['recent-categories']`.
- `transactions/api.ts`: `Transaction` (linha da tabela); `useSaveTransaction()`: novo → `upsert(row, { onConflict: 'id', ignoreDuplicates: true })`; edição → `update` por `id`; `useDeleteTransaction()`; `useRestoreTransaction()` (insere a linha apagada com o mesmo `id`, também com `ignoreDuplicates`). Sucesso invalida `['transactions']` e `['recent-categories']`.
- `<TransactionForm initial?: Transaction onDone(): void />`: `id` de `initial` ou `crypto.randomUUID()` guardado num `useRef` ao montar. Campo Valor com `inputMode="decimal"` e foco ao abrir; Gasto/Entrada como dois botões de rádio; categorias como botões de rádio (as 3 recentes primeiro, depois as ativas por ordem; a categoria de `initial` aparece mesmo arquivada); Data (padrão `todaySP()`); Descrição. Salvar desativado durante o envio. Erro mostra `errorMessage` e mantém os valores.
- `<LaunchDialog />`: `<dialog>` aberto pelo "+" (título "Novo lançamento"; "Editar lançamento" quando recebe `initial`), monta um `TransactionForm` novo a cada abertura e mostra no toast "Lançamento salvo." ao concluir. Exporta `useLaunch(): { open(initial?: Transaction): void }` para a lista abrir a edição.

- [ ] **Step 1:** `schema.test.ts` que falha: "1.234,56" → 123456; "0" e "10.000.000,01" dão a mensagem de valor; gasto sem categoria dá `'Escolha uma categoria.'`; entrada com categoria sai `null`; descrição `'  '` sai `null`; 141 caracteres dá erro.
- [ ] **Step 2:** `TransactionForm.test.tsx` que falha (Supabase simulado com `vi.mock('../auth/client')`): dois cliques em Salvar mandam um `upsert` só; "retry after a network error reuses the same id" (primeira chamada rejeita `TypeError`, aparece "Sem conexão. Tente de novo.", o valor digitado continua, a segunda chamada usa o mesmo `id`); com `initial` de categoria arquivada, ela aparece marcada; sem `initial`, a arquivada não aparece; as 3 recentes aparecem antes das outras.
- [ ] **Step 3:** `npx vitest run src/features/transactions`. Esperado: FAIL.
- [ ] **Step 4:** Implementar conforme Interfaces.
- [ ] **Step 5:** `npm test; npm run typecheck; npm run lint`. Esperado: PASS.
- [ ] **Step 6:** E2E que falha e passa (`transactions.spec.ts`, mobile e desktop): conta nova → "+" → digita "12,50" → toca "Mercado" → Salvar → aviso "Lançamento salvo." (a lista é coberta na Task 5). `npm run test:e2e`. Esperado: PASS.
- [ ] **Step 7:** Commit `feat(transactions): add quick launch panel`.

### Task 5: Tela Lançamentos — lista, filtros, edição, apagar e desfazer

**Files:**
- Create: `src/pages/Transactions.tsx`, `src/features/transactions/useTransactionList.ts` (+ `.test.ts`), `src/features/transactions/TransactionRow.tsx`
- Modify: `src/app/router.tsx` (rota `lancamentos`, lazy), `tests/e2e/transactions.spec.ts`

**Interfaces:**
- Consumes: `list_transactions` (Task 2); `QueryStatus`, `MonthPicker`, `useToast`, `formatMonth`, `lastDayOf` (Task 3); `useCategories`, `useLaunch`, `useDeleteTransaction`, `useRestoreTransaction` (Task 4).
- `TransactionFilters = { from: string; to: string; kind: 'expense' | 'income' | null; categoryId: string | null; search: string; sort: 'date_desc' | 'date_asc' | 'amount_desc' | 'amount_asc' }`.
- `nextCursor(last: Transaction, sort): { p_after_date, p_after_amount, p_after_id }` (exportada e testada); `useTransactionList(filters)` = `useInfiniteQuery` com chave `['transactions', filters]`, 50 por página, `getNextPageParam` → `undefined` quando a página veio com menos de 50.
- Mês no endereço: `?mes=2027-01` (padrão: mês de `todaySP()`). Período "Mês" usa `monthOf`..`lastDayOf`; "Intervalo" mostra De/Até. Pesquisa com espera de 300 ms. Ordenação: "Mais recentes", "Mais antigos", "Maior valor", "Menor valor".
- Linha: descrição (ou nome da categoria; entrada sem descrição mostra "Entrada"), categoria, data `dd/mm`, valor com sinal ("−R$ 12,50" / "+R$ 1.000,00"). Tocar abre `useLaunch().open(transaction)`.
- O formulário de edição ganha "Apagar": apaga na hora, fecha o painel e mostra o aviso "Lançamento apagado." com "Desfazer" (6 s), que chama `useRestoreTransaction` com a linha apagada; se falhar, mostra `errorMessage`.
- Vazio: "Nenhum lançamento neste mês." com botão "Lançar"; com filtros: "Nada encontrado com esses filtros." com "Limpar filtros". Fim da lista: botão "Carregar mais" enquanto houver próxima página.

- [ ] **Step 1:** `useTransactionList.test.ts` que falha: `nextCursor` para `date_desc` e `amount_asc`; `getNextPageParam` devolve `undefined` para página de 49 itens.
- [ ] **Step 2:** `npx vitest run src/features/transactions`. Esperado: FAIL; implementar; PASS.
- [ ] **Step 3:** E2E que falha (`transactions.spec.ts`): lança dois gastos e uma entrada, vê os três em Lançamentos com os sinais; pesquisa acha só o da descrição; filtro "Entradas" mostra só a entrada; edita o valor de um e vê o novo valor; apaga, vê "Lançamento apagado.", toca "Desfazer" e o lançamento volta; "Mês anterior" mostra "Nenhum lançamento neste mês."
- [ ] **Step 4:** Implementar a tela e a rota.
- [ ] **Step 5:** `npm test; npm run typecheck; npm run lint; npm run test:e2e`. Esperado: PASS (incluindo axe nas telas novas, como em `settings.spec.ts`).
- [ ] **Step 6:** Commit `feat(transactions): add transactions list with filters and undo`.

### Task 6: Tela Categorias

**Files:**
- Create: `src/pages/Categories.tsx`, `tests/e2e/categories.spec.ts`
- Modify: `src/features/categories/api.ts`, `src/app/router.tsx` (rota `mais/categorias`), `src/pages/Settings.tsx` (link "Categorias")

**Interfaces:**
- Consumes: `categories`, `reorder_categories` (Task 1); `useCategories` (Task 4); `QueryStatus`, `errorMessage` (Task 3).
- `useCreateCategory(name)` (`sort_order` = maior + 1), `useRenameCategory(id, name)`, `useArchiveCategory(id, archived: boolean)`, `useReorderCategories(ids)`; todos invalidam `['categories']`. Nome: `btrim`, 1 a 40, senão `'Use de 1 a 40 caracteres.'`; repetido → `errorMessage` (23505).
- Tela: ativas com Renomear, "Subir"/"Descer" (`aria-label` com o nome) e Arquivar; campo "Nova categoria"; seção "Arquivadas" com Restaurar.

- [ ] **Step 1:** E2E que falha: cria "Pets", renomeia para "Pet", sobe uma posição, arquiva e ela some do painel Lançar e aparece em "Arquivadas"; restaurar volta; criar "mercado" mostra "Já existe uma categoria com esse nome."
- [ ] **Step 2:** Implementar.
- [ ] **Step 3:** `npm test; npm run typecheck; npm run lint; npm run test:e2e`. Esperado: PASS.
- [ ] **Step 4:** Commit `feat(categories): manage categories`.

### Task 7: Produção

- [ ] **Step 1:** Rodar a lista completa da Global Constraints; push na `main`; acompanhar CI e Deploy até verde.
- [ ] **Step 2:** `npm run test:prod`. Esperado: PASS.
- [ ] **Step 3:** No navegador integrado, com o Vicente logado: a conta dele tem as 11 categorias (backfill), lançar, ver na lista, apagar e desfazer, criar e arquivar categoria. Apagar o que foi lançado de teste.
- [ ] **Step 4:** `docs/security.md`: incluir `categories`, `transactions` e as duas funções na tabela de RLS/funções. Commit `docs: add 1B tables to the security model`, push.
