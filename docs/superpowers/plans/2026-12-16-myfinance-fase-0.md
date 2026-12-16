# MyFinance Fase 0 (base) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Publicar um "olá mundo" do MyFinance em `vicentebrenner.com/myfinance`, com tema claro e escuro, banco local e de produção com RLS testado, CI completa e deploy com aprovação, sem nenhuma funcionalidade de usuário ainda.

**Architecture:** SPA React + Vite servida como site estático no Render, no subcaminho `/myfinance/`, roteada pelo Cloudflare. Supabase local (Docker) para dev e CI, um projeto Supabase de produção. GitHub Actions roda os testes, e o deploy aplica as migrations (com aprovação manual) antes de publicar o site.

**Tech Stack:** React, Vite, TypeScript (strict), React Router, Tailwind CSS v4, Supabase (CLI, Postgres, pgTAP), Vitest, Playwright, Lighthouse CI, GitHub Actions, Render, Cloudflare Workers.

**Spec:** `docs/superpowers/specs/2026-12-16-myfinance-design.md` (seções 5, 10, 12, 13, 16 e 17 são as que esta fase implementa).

## Global Constraints

- Todo comando roda no **PowerShell** do Windows 11. Encadear com `;`, nunca `&&`.
- Commit e push **só quando o Vicente pedir**. Os passos "Commit" deste plano ficam parados até ele pedir. Mensagens em inglês, em Conventional Commits.
- Criar conta, aceitar termos, mudar DNS ou configuração de serviço externo: **pedir o "ok" do Vicente antes**. Senhas e códigos ficam com ele.
- Base do app: `base: '/myfinance/'` (Vite) e `basename="/myfinance"` (React Router).
- Fuso `America/Sao_Paulo`, dinheiro em centavos inteiros, interface em pt-BR, identificadores de código em inglês.
- Nenhum segredo no repositório nem no bundle. A chave `service_role`/secret não é usada.
- Cores exatamente as da tabela da seção 10 da especificação.
- Versões: instalar as estáveis atuais (`@latest`). Não fixar versão sem motivo.
- O que estiver marcado **[Verificar]** na especificação é conferido antes de virar código.

## Review Focus

1. **Deep link e F5 em rota interna em produção** (`/myfinance/qualquer-coisa`): o app tem que abrir, não um 404 do Render. Teste: Task 11, `tests/smoke/prod.spec.ts`.
2. **Tema sem "piscar" com a CSP sem `unsafe-inline`:** um script inline seria bloqueado em produção. O tema inicial vem de um script externo síncrono. Teste: Task 4, Playwright com `colorScheme: 'dark'` confere a classe `dark` no `<html>` já no carregamento.
3. **Valor digitado do jeito que as pessoas digitam:** "R$ 1.000", " 12,3 ", "1000". Teste: Task 3.
4. **"Hoje" no aparelho em outro fuso ou perto da meia-noite UTC:** tem que dar a data de São Paulo. Teste: Task 3.
5. **Segredo indo parar no bundle:** o build não pode conter `service_role`, `sb_secret_` nem a senha do banco. Teste: Task 7, `scripts/check-dist-secrets.mjs` na CI.

---

### Task 1: Verificar o roteamento do Churrasdora

Só leitura. Nenhuma mudança em Cloudflare ou Render.

**Files:**
- Create: `docs/deploy.md` (rascunho, entra no repositório na Task 2)

**Interfaces:**
- Produces: `ROUTING_MODE`, que vale `strip` (o Cloudflare tira `/myfinance` antes de repassar) ou `keep` (repassa o caminho igual), e o mecanismo usado (Worker, Origin Rule ou outro). As Tasks 2, 10 e 11 dependem disso.

- [ ] **Step 1:** Pedir ao Vicente para fazer login no Cloudflare e no Render pelo navegador integrado.
- [ ] **Step 2:** No Cloudflare (`vicentebrenner.com`), ler Workers & Routes, Rules (Origin, Transform, Redirect, Page Rules) e DNS. Anotar o que trata `/churrasdora*`.
- [ ] **Step 3:** No Render, ler o serviço do Churrasdora: tipo (static ou web), Redirects/Rewrites, domínios e publish path.
- [ ] **Step 4:** Abrir `https://vicentebrenner.com/churrasdora/` e um asset dele, e comparar com o caminho servido pelo `*.onrender.com`, para confirmar `strip` ou `keep`.
- [ ] **Step 5:** Escrever `docs/deploy.md` com o mecanismo, o `ROUTING_MODE`, prints sem dados pessoais e o passo a passo para replicar em `/myfinance`. Se o Churrasdora usa um Worker, anotar se ele pode receber uma segunda rota ou se o MyFinance terá o seu.
- [ ] **Step 6:** Mostrar ao Vicente o que foi encontrado antes de seguir.

---

### Task 2: Projeto base (Vite + React + TS no subcaminho)

**Files:**
- Create: `package.json`, `vite.config.ts`, `tsconfig*.json`, `index.html`, `src/main.tsx`, `src/app/router.tsx`, `src/app/App.tsx`, `src/app/NotFound.tsx`, `src/app/App.test.tsx`, `eslint.config.js`, `.prettierrc`, `.editorconfig`, `.gitignore`, `.env.example`, `LICENSE` (MIT, Vicente Brenner), `README.md` (provisório), `SITUACAO.md`
- Move: a especificação e este plano para `docs/superpowers/` dentro do repositório, junto com `docs/deploy.md`. Os quatro SVGs aprovados (`brand/*.svg`: logo claro, logo escuro, ícone e ícone maskable) vão para `docs/brand/`. A pasta `brand/rascunhos/` não vai.

**Interfaces:**
- Consumes: `ROUTING_MODE` da Task 1 (define `build.outDir`: `dist` se `strip`, `dist/myfinance` se `keep`).
- Produces: `router` (React Router `createBrowserRouter`, `basename: '/myfinance'`), rotas `/` → `App` e `*` → `NotFound`. Scripts npm: `dev`, `build`, `preview`, `lint`, `typecheck`, `format:check`, `test`, `test:api`, `test:e2e`, `db:start`, `db:test`, `db:reset`.

- [ ] **Step 1:** Perguntar ao Vicente em qual pasta criar o projeto. Recomendar fora do OneDrive (ex.: `D:\Arquivos grandes\myfinance`), porque o OneDrive sincronizaria `node_modules` e atrapalharia o Docker.
- [ ] **Step 2:** Criar o projeto e instalar o básico:
```powershell
npm create vite@latest myfinance -- --template react-ts
```
```powershell
cd myfinance; npm install; npm install react-router; npm install -D vitest @testing-library/react @testing-library/jest-dom jsdom prettier
```
- [ ] **Step 3:** `git init` local (sem repositório remoto ainda). O `.gitignore` inclui `node_modules`, `dist`, `.env*` com exceção `!.env.example`, `SITUACAO.md`, `.superpowers/`, `supabase/.temp`, `playwright-report`, `test-results` e `.lighthouseci`.
- [ ] **Step 4: Escrever o teste que falha** em `src/app/App.test.tsx`:
```tsx
it('renders the home at /myfinance/', async () => {
  window.history.pushState({}, '', '/myfinance/');
  render(<RouterProvider router={router} />);
  expect(await screen.findByRole('heading', { name: 'MyFinance' })).toBeInTheDocument();
});
it('renders NotFound for unknown routes under the base', async () => {
  window.history.pushState({}, '', '/myfinance/nao-existe');
  render(<RouterProvider router={router} />);
  expect(await screen.findByText('Página não encontrada')).toBeInTheDocument();
});
```
- [ ] **Step 5:** Rodar `npx vitest run src/app`. Esperado: FAIL (`router` não existe).
- [ ] **Step 6:** Implementar `src/app/router.tsx`, `App.tsx` (um `<h1>MyFinance</h1>` e o texto "Em construção") e `NotFound.tsx` ("Página não encontrada" + link para o início). `vite.config.ts` com `base: '/myfinance/'`, `test.environment: 'jsdom'` e `test.include: ['src/**/*.test.{ts,tsx}']`. TypeScript com `strict: true` e `noUncheckedIndexedAccess: true`.
- [ ] **Step 7:** Rodar `npx vitest run src/app`. Esperado: PASS.
- [ ] **Step 8:** Rodar `npm run build`, depois `Select-String -Path dist\index.html -Pattern '/myfinance/assets/'` (ou `dist\myfinance\index.html` se `keep`). Esperado: encontra.
- [ ] **Step 9:** Configurar ESLint (com `typescript-eslint` e `eslint-plugin-react-hooks`) e Prettier. Rodar `npm run lint; npm run typecheck; npm run format:check`. Esperado: sem erros.
- [ ] **Step 10:** Criar `SITUACAO.md` (fora do git) com o estado: Fase 0, Task 2 concluída, próximo passo.
- [ ] **Step 11: Commit** (quando o Vicente pedir): `chore: scaffold vite react app under /myfinance base`

---

### Task 3: Dinheiro e datas (`money.ts`, `dates.ts`)

Ficam prontos aqui porque toda a Fase 1 usa.

**Files:**
- Create: `src/lib/money.ts`, `src/lib/money.test.ts`, `src/lib/dates.ts`, `src/lib/dates.test.ts`

**Interfaces:**
- Produces:
  - `parseBRL(input: string): number | null`: texto → centavos inteiros. `null` se inválido, ≤ 0 ou > 1.000.000.000.
  - `formatBRL(cents: number): string`: centavos → `"R$ 1.234,56"`, via `Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })`.
  - `MAX_CENTS = 1_000_000_000`
  - `todaySP(now?: Date): string`: `'YYYY-MM-DD'` em `America/Sao_Paulo`.
  - `monthOf(isoDate: string): string`: `'YYYY-MM-01'`.
  - `addMonths(month: string, n: number): string`: soma meses num `'YYYY-MM-01'`.

- [ ] **Step 1: Escrever os testes que falham.** `money.test.ts`:
```ts
it.each([
  ['1.234,56', 123456], ['1234,56', 123456], ['0,5', 50], ['10', 1000],
  ['R$ 1.000', 100000], [' 12,3 ', 1230], ['10.000.000,00', 1_000_000_000],
])('parseBRL(%s) = %d', (input, cents) => expect(parseBRL(input)).toBe(cents));
it.each(['', 'abc', '1,234', '-5', '0', '0,00', '10.000.000,01', '1.23,4', '12,3,4'])(
  'parseBRL(%s) = null', (input) => expect(parseBRL(input)).toBeNull());
it('formatBRL uses pt-BR currency format', () => {
  expect(formatBRL(123456)).toBe('R$\u00a01.234,56');
  expect(formatBRL(5)).toBe('R$\u00a00,05');
});
it('never uses floating point for 0,1 + 0,2', () => {
  expect(parseBRL('0,1')! + parseBRL('0,2')!).toBe(parseBRL('0,3'));
});
```
`dates.test.ts`:
```ts
it('todaySP returns Sao Paulo date near UTC midnight', () => {
  expect(todaySP(new Date('2027-02-01T02:30:00Z'))).toBe('2027-01-31');
  expect(todaySP(new Date('2027-02-01T03:00:00Z'))).toBe('2027-02-01');
});
it('monthOf and addMonths', () => {
  expect(monthOf('2027-01-31')).toBe('2027-01-01');
  expect(addMonths('2027-11-01', 3)).toBe('2028-02-01');
  expect(addMonths('2027-03-01', -3)).toBe('2026-12-01');
});
```
- [ ] **Step 2:** Rodar `npx vitest run src/lib`. Esperado: FAIL.
- [ ] **Step 3:** Implementar. `parseBRL`: tirar `R$` e espaços. Aceitar só `^\d{1,3}(\.\d{3})*(,\d{1,2})?$` ou `^\d+(,\d{1,2})?$`. Montar os centavos juntando os dígitos como texto (inteiro + decimais completados com zero) e converter com `Number`. Proibido `parseFloat`. `todaySP`: `Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' })`.
- [ ] **Step 4:** Rodar `npx vitest run src/lib`. Esperado: PASS.
- [ ] **Step 5: Commit** (quando o Vicente pedir): `feat(lib): add BRL money and Sao Paulo date helpers`

---

### Task 4: Tema claro e escuro (tokens + Tailwind)

**Files:**
- Create: `src/styles/tokens.css`, `src/styles/base.css`, `public/theme-init.js`, `src/app/theme.ts`, `src/app/theme.test.ts`, `src/app/ThemeToggle.tsx`
- Modify: `index.html` (carregar `/myfinance/theme-init.js` no `<head>`, sem `async`/`defer`; favicon `<link rel="icon" type="image/svg+xml" href="/myfinance/favicon.svg">`), `src/app/App.tsx` (usar o `ThemeToggle` e trocar o `<h1>` de texto pelo logo, com o SVG claro ou escuro conforme o tema e `alt`/`aria-label` "MyFinance", mantendo o heading acessível com esse nome), `vite.config.ts` (plugin `@tailwindcss/vite`)
- Create: `public/favicon.svg` (cópia de `docs/brand/myfinance-icon.svg`), `src/assets/logo-light.svg` e `src/assets/logo-dark.svg` (cópias dos SVGs do logo), `public/manifest.webmanifest`, `scripts/make-icons.mjs`
- Regra (Apêndice A da especificação): **dentro do site, só o nome**. O ícone fica só no favicon, no atalho da tela inicial e na Play Store.
- `scripts/make-icons.mjs` (dev dependency `sharp`) gera, a partir dos SVGs de `docs/brand/`: `public/favicon-32.png`, `public/apple-touch-icon.png` (180), `public/icon-192.png`, `public/icon-512.png` e `public/icon-maskable-512.png` (de `myfinance-icon-maskable.svg`). Os PNGs gerados entram no git, e o script roda só quando o ícone mudar.
- `index.html` também recebe `<link rel="icon" type="image/png" sizes="32x32" href="/myfinance/favicon-32.png">`, `<link rel="apple-touch-icon" href="/myfinance/apple-touch-icon.png">`, `<link rel="manifest" href="/myfinance/manifest.webmanifest">` e `<meta name="theme-color" content="#1E5A3C">`.
- `manifest.webmanifest`: `name` e `short_name` "MyFinance", `lang` "pt-BR", `start_url` e `scope` "/myfinance/", `display` "standalone", `background_color` "#FBFAF6", `theme_color` "#1E5A3C", e os ícones 192, 512 e maskable 512 (`"purpose": "maskable"`). Nesta fase não tem service worker: o app instalado precisa de internet.

**Interfaces:**
- Produces:
  - `type ThemePref = 'system' | 'light' | 'dark'`
  - `resolveTheme(pref: ThemePref, systemDark: boolean): 'light' | 'dark'`
  - `applyTheme(pref: ThemePref): void`: grava em `localStorage['myfinance.theme']` e põe ou tira a classe `dark` no `<html>`.
  - Variáveis CSS `--color-bg`, `--color-surface`, `--color-text`, `--color-muted`, `--color-primary`, `--color-primary-btn`, `--color-on-primary`, `--color-mint`, `--color-track`, `--color-alert`, `--color-alert-text`, `--color-danger`, `--color-border`, com os valores da seção 10 da especificação, expostas ao Tailwind via `@theme`.

- [ ] **Step 1:** `npm install tailwindcss @tailwindcss/vite`
- [ ] **Step 2: Escrever o teste que falha** em `src/app/theme.test.ts`:
```ts
it.each([
  ['system', true, 'dark'], ['system', false, 'light'],
  ['light', true, 'light'], ['dark', false, 'dark'],
])('resolveTheme(%s, %s) = %s', (pref, sys, out) =>
  expect(resolveTheme(pref as ThemePref, sys)).toBe(out));
it('applyTheme persists and toggles the html class', () => {
  applyTheme('dark');
  expect(localStorage.getItem('myfinance.theme')).toBe('dark');
  expect(document.documentElement.classList.contains('dark')).toBe(true);
});
```
- [ ] **Step 3:** Rodar `npx vitest run src/app/theme.test.ts`. Esperado: FAIL.
- [ ] **Step 4:** Implementar `theme.ts`, os tokens (tema claro em `:root`, escuro em `.dark`), a variante `@custom-variant dark (&:where(.dark, .dark *));` e `public/theme-init.js` (lê o `localStorage`, usa `matchMedia('(prefers-color-scheme: dark)')` e aplica a classe antes da primeira pintura). `ThemeToggle`: três opções (Sistema, Claro, Escuro), acessível por teclado e com `aria-pressed`.
- [ ] **Step 5:** Rodar `npx vitest run`. Esperado: PASS.
- [ ] **Step 6:** Rodar `npm run dev` e conferir no navegador integrado, nos dois temas, com o Vicente vendo. A página "olá mundo" usa só tokens, sem cor escrita direto.
- [ ] **Step 7: Commit** (quando o Vicente pedir): `feat(ui): add light and dark theme tokens`

---

### Task 5: Supabase local, primeira migration e pgTAP

**Files:**
- Create: `supabase/config.toml` (via `init`), `supabase/migrations/<timestamp>_profiles.sql`, `supabase/tests/database/profiles.test.sql`, `supabase/seed.sql` (vazio por enquanto, com o comentário "somente dados fictícios"), `src/lib/supabase.ts`

**Interfaces:**
- Produces:
  - Tabela `public.profiles` conforme a seção 9 da especificação (`user_id`, `display_name`, `theme`, `onboarding_done`, `created_at`, `updated_at`).
  - Trigger `on_auth_user_created` → `public.handle_new_user()` (`SECURITY DEFINER`, `set search_path = ''`), que cria o perfil.
  - Função `public.set_updated_at()` de trigger, reutilizada por todas as tabelas futuras.
  - Política `own_rows` (padrão da seção 9) e `REVOKE ALL ON public.profiles FROM anon`.
  - `supabase` em `src/lib/supabase.ts`: `createClient(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_ANON_KEY)`.

- [ ] **Step 1:** Com o Docker Desktop aberto: `npm install -D supabase; npx supabase init; npx supabase start`. Copiar a URL da API e a chave anon para o `.env.local`. Ajustar o `.env.example` (só os nomes).
- [ ] **Step 2: Escrever o teste que falha** em `supabase/tests/database/profiles.test.sql`:
```sql
begin;
select plan(5);
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'a@test.local'),
  ('00000000-0000-0000-0000-00000000000b', 'b@test.local');
select is((select count(*) from public.profiles)::int, 2, 'profile created on signup');
select ok((select relrowsecurity from pg_class where oid = 'public.profiles'::regclass), 'RLS enabled');
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
select is((select count(*) from public.profiles)::int, 1, 'A sees only own profile');
select is_empty($$ update public.profiles set display_name = 'x'
  where user_id = '00000000-0000-0000-0000-00000000000b' returning 1 $$, 'A cannot update B');
reset role;
set local role anon;
select throws_ok('select * from public.profiles', '42501', null, 'anon has no access');
select * from finish();
rollback;
```
- [ ] **Step 3:** Rodar `npx supabase test db`. Esperado: FAIL (a tabela não existe).
- [ ] **Step 4:** Escrever a migration (`npx supabase migration new profiles`) com tabela, `CHECK`s, triggers, RLS, política e revoke.
- [ ] **Step 5:** Rodar `npx supabase db reset; npx supabase test db; npx supabase db lint`. Esperado: 5/5 PASS e lint sem erros.
- [ ] **Step 6:** Gerar os tipos: `npx supabase gen types typescript --local | Out-File -Encoding utf8 src/types/database.ts`.
- [ ] **Step 7: Commit** (quando o Vicente pedir): `feat(db): add profiles table with RLS and pgTAP tests`

---

### Task 6: Playwright e teste de isolamento pela API

**Files:**
- Create: `playwright.config.ts`, `tests/e2e/smoke.spec.ts`, `vitest.api.config.ts`, `tests/api/helpers.ts`, `tests/api/profiles.isolation.test.ts`

**Interfaces:**
- Consumes: `router` (Task 2), `ThemeToggle` (Task 4), `profiles` + RLS (Task 5).
- Produces:
  - Projetos Playwright `mobile` (`devices['Pixel 7']`) e `desktop` (1280×800). `webServer`: `npm run build; npx vite preview --port 4173`. `baseURL: 'http://localhost:4173/myfinance/'`.
  - `createTestUser(email: string): Promise<SupabaseClient>` em `tests/api/helpers.ts`: cadastra e devolve o cliente logado. Usa o Supabase local (confirmação de e-mail desligada no local) e as variáveis do `.env.local`.

- [ ] **Step 1:** `npm install -D @playwright/test; npx playwright install chromium`
- [ ] **Step 2: Escrever os testes** em `tests/e2e/smoke.spec.ts`:
```ts
test('home loads under /myfinance/', async ({ page }) => {
  await page.goto('./');
  await expect(page.getByRole('heading', { name: 'MyFinance' })).toBeVisible();
});
test('deep link renders in-app NotFound', async ({ page }) => {
  await page.goto('./nao-existe');
  await expect(page.getByText('Página não encontrada')).toBeVisible();
});
test('dark system theme applies before app renders', async ({ browser }) => {
  const ctx = await browser.newContext({ colorScheme: 'dark' });
  const page = await ctx.newPage();
  await page.goto('http://localhost:4173/myfinance/');
  await expect(page.locator('html')).toHaveClass(/dark/);
});
test('theme choice persists after reload', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('button', { name: 'Escuro' }).click();
  await page.reload();
  await expect(page.locator('html')).toHaveClass(/dark/);
});
```
E em `tests/api/profiles.isolation.test.ts`:
```ts
it('user B cannot read or change user A profile through the API', async () => {
  const a = await createTestUser(`a-${crypto.randomUUID()}@test.local`);
  const b = await createTestUser(`b-${crypto.randomUUID()}@test.local`);
  const aId = (await a.auth.getUser()).data.user!.id;
  const read = await b.from('profiles').select('*').eq('user_id', aId);
  expect(read.data).toEqual([]);
  const upd = await b.from('profiles').update({ display_name: 'hack' }).eq('user_id', aId).select();
  expect(upd.data).toEqual([]);
});
```
- [ ] **Step 3:** Rodar `npx playwright test` e `npx vitest run -c vitest.api.config.ts` (Supabase local ligado). Esperado: PASS nos dois. Se algum falhar, corrigir o código da task correspondente, não o teste.
- [ ] **Step 4: Commit** (quando o Vicente pedir): `test: add playwright smoke and api isolation tests`

---

### Task 7: CI (`ci.yml`), limite de bundle, segredos no build e Lighthouse

**Files:**
- Create: `.github/workflows/ci.yml`, `scripts/check-bundle.mjs`, `scripts/check-dist-secrets.mjs`, `lighthouserc.json`, `src/lib/api/index.ts`, `src/lib/api/mock/index.ts`

**Interfaces:**
- Consumes: scripts npm (Task 2), testes (Tasks 3 a 6).
- Produces:
  - `src/lib/api/index.ts` exporta `api`. Com `import.meta.env.MODE === 'mock'`, carrega `./mock` por `import()` dinâmico. Senão, usa o Supabase. Na Fase 0, `api` só tem `health(): Promise<'ok'>`.
  - `scripts/check-bundle.mjs`: soma o gzip dos `.js` referenciados pelo `index.html` do build. Falha acima de **170 KB**.
  - `scripts/check-dist-secrets.mjs`: varre o `dist/` e falha se achar `service_role`, `sb_secret_`, `SUPABASE_DB_PASSWORD` ou `-----BEGIN`.

- [ ] **Step 1:** Escrever os dois scripts e testar na mão: rodar com o build atual (esperado: passa) e depois com um arquivo falso `dist/x.js` contendo `sb_secret_teste` (esperado: o de segredos falha). Apagar o arquivo falso.
- [ ] **Step 2:** `npm install -D @lhci/cli`. O `lighthouserc.json` usa `startServerCommand: "npx vite preview --port 4173"` sobre um `vite build --mode mock`, `url: ["http://localhost:4173/myfinance/"]`, preset celular e asserções `categories:performance >= 0.9` e `categories:accessibility >= 0.9`.
- [ ] **Step 3:** Rodar `npx vite build --mode mock; npx lhci autorun`. Esperado: asserções passam.
- [ ] **Step 4:** Escrever o `ci.yml` (on: `pull_request` e `push` na `main`). Jobs, cada um com `actions/setup-node` (LTS, cache npm) e `npm ci`:
  - `lint`: `npm run lint; npm run typecheck; npm run format:check`
  - `unit`: `npm test`
  - `db`: `npx supabase start -x <serviços não usados>` (excluir studio, imgproxy, logs e afins, com os nomes que `npx supabase start --help` listar na versão instalada; manter Postgres, Auth e a API REST), depois `npx supabase test db` e `npx supabase db lint`
  - `api`: Supabase local + `npm run test:api` (pega as chaves com `npx supabase status -o env`)
  - `e2e`: `npx playwright install --with-deps chromium; npx playwright test`, e sobe o relatório como artifact se falhar
  - `build`: `npm run build; node scripts/check-bundle.mjs; node scripts/check-dist-secrets.mjs`
  - `lighthouse`: build `mock` + `npx lhci autorun`
  - Nenhum job usa segredo de produção.
- [ ] **Step 5:** Validar a sintaxe com `npx --yes @action-validator/cli .github/workflows/ci.yml` (ou equivalente). A execução real acontece no primeiro push, na Task 8.
- [ ] **Step 6: Commit** (quando o Vicente pedir): `ci: add lint, test, db, e2e, bundle and lighthouse jobs`

---

### Task 8: Repositório no GitHub, segurança e quadro

Ações externas: cada passo com o "ok" do Vicente.

**Files:**
- Create: `.github/workflows/codeql.yml`, `.github/dependabot.yml`, `.github/ISSUE_TEMPLATE/feature.yml`, `.github/ISSUE_TEMPLATE/bug.yml`, `.github/pull_request_template.md`

**Interfaces:**
- Produces: repositório `github.com/<usuario>/myfinance` (público), quadro "MyFinance" no GitHub Projects, labels `phase-0`, `phase-1`, `phase-2`, `db`, `ui`, `security`, `docs`, `ci`, e as issues 1 a 18 da seção 17.2 da especificação, numeradas nessa ordem.

- [ ] **Step 1:** Escrever o `codeql.yml` (javascript-typescript, em PR, push na `main` e semanal) e o `dependabot.yml` (npm e github-actions, semanal, com `groups` para atualizações menores e de patch).
- [ ] **Step 2:** Com o "ok" do Vicente: `gh repo create myfinance --public --source . --remote origin`. O push só quando ele pedir.
- [ ] **Step 3:** Com o "ok": ligar secret scanning e push protection (`gh api -X PATCH repos/{owner}/myfinance -f security_and_analysis[secret_scanning][status]=enabled -f security_and_analysis[secret_scanning_push_protection][status]=enabled`). Proteger a `main` com PR obrigatório e os checks da CI.
- [ ] **Step 4:** Criar o quadro, as labels e as 18 issues (`gh project create`, `gh label create`, `gh issue create`). Marcar como concluídas as que já estiverem prontas.
- [ ] **Step 5:** Depois do primeiro push (quando o Vicente pedir), conferir no GitHub que todos os jobs da CI e o CodeQL ficaram verdes. Esperado: tudo verde.
- [ ] **Step 6: Commit** (quando o Vicente pedir): `chore(github): add codeql, dependabot and templates`

---

### Task 9: Supabase de produção e deploy com aprovação

**Files:**
- Create: `.github/workflows/deploy.yml`

**Interfaces:**
- Produces: projeto Supabase de produção (região `sa-east-1`), GitHub Environment `production` (revisor obrigatório: Vicente) com `SUPABASE_ACCESS_TOKEN`, `SUPABASE_DB_PASSWORD`, `SUPABASE_PROJECT_REF` e `RENDER_DEPLOY_HOOK_URL` (este preenchido na Task 10). Workflow `deploy.yml`: job `migrate`, depois job `deploy-site`.

- [ ] **Step 1:** Com o Vicente logado e com o "ok" dele: criar o projeto Supabase "myfinance" em São Paulo. A senha do banco é gerada e guardada por ele.
- [ ] **Step 2:** Com o "ok": criar o Environment `production` no repositório e cadastrar os segredos (o Vicente cola os valores; Claude não vê nem repete).
- [ ] **Step 3:** Escrever o `deploy.yml`: disparo por `workflow_run` da CI concluída com sucesso na `main`. Job `migrate` (`environment: production`, runner Ubuntu): `npx supabase link --project-ref "$SUPABASE_PROJECT_REF"` e `npx supabase db push`, com os segredos passados por `env:`. Job `deploy-site` (depende de `migrate`): `curl -fsS -X POST "$RENDER_DEPLOY_HOOK_URL"`.
- [ ] **Step 4:** Depois do push (quando o Vicente pedir), aprovar o deploy e conferir no painel do Supabase que `public.profiles` existe com RLS ligado.
- [ ] **Step 5: Commit** (quando o Vicente pedir): `ci: add production deploy with approved migrations`

---

### Task 10: Render (site estático, rewrite e cabeçalhos)

**Files:**
- Create: `render.yaml`

**Interfaces:**
- Consumes: `ROUTING_MODE` (Task 1), referência do projeto Supabase (Task 9).
- Produces: Static Site `myfinance` no Render (deploy automático desligado) e a URL `*.onrender.com`. O deploy hook fica salvo no Environment `production`.

- [ ] **Step 1:** Escrever o `render.yaml`: serviço estático, `buildCommand: npm ci && npm run build` (roda no Linux do Render), `staticPublishPath` conforme o `ROUTING_MODE` e rewrite `/*` → `/index.html` (`strip`) ou `/myfinance/*` → `/myfinance/index.html` (`keep`). Cabeçalhos: a CSP e os demais da seção 12 da especificação, com o `<ref>` real e HSTS sem `includeSubDomains`. `Cache-Control` imutável para `assets/*` e `no-cache` para o `index.html`. Variáveis `VITE_*` como `sync: false`. **[Verificar]** Conferir os nomes atuais dos campos (`routes`, `headers`, deploy automático) na documentação de Blueprint do Render antes de aplicar.
- [ ] **Step 2:** Com o "ok": criar o serviço pelo Blueprint, preencher as variáveis `VITE_*` (a URL e a chave pública de produção) e desligar o deploy automático. O Vicente copia o deploy hook para o segredo `RENDER_DEPLOY_HOOK_URL`.
- [ ] **Step 3:** Disparar o hook e abrir a URL `onrender.com` no caminho certo. Esperado: o "olá mundo" carrega, F5 numa rota interna funciona e os cabeçalhos aparecem (conferir na aba de rede do navegador integrado).
- [ ] **Step 4: Commit** (quando o Vicente pedir): `chore(deploy): add render static site blueprint`

---

### Task 11: Rota no Cloudflare, keep-alive e teste de produção

**Files:**
- Create: `supabase/migrations/<timestamp>_keepalive.sql`, `supabase/tests/database/keepalive.test.sql`, `infra/cloudflare/wrangler.toml`, `infra/cloudflare/src/index.ts`, `infra/cloudflare/src/rewrite.ts`, `infra/cloudflare/src/rewrite.test.ts`, `tests/smoke/prod.spec.ts`

**Interfaces:**
- Consumes: `ROUTING_MODE` e o mecanismo da Task 1, URL do Render (Task 10).
- Produces:
  - `ops.heartbeat` (uma linha, `id = 1`) e `public.keepalive(): void` (`SECURITY DEFINER`, `set search_path = ''`, `GRANT EXECUTE` só para `anon`), que faz `update ops.heartbeat set pinged_at = now()`.
  - Worker `myfinance-edge`: `scheduled` diário (`crons = ["0 9 * * *"]`) que chama `POST {SUPABASE_URL}/rest/v1/rpc/keepalive` com a chave pública. Se a Task 1 pedir Worker de roteamento, também `fetch` com rota `vicentebrenner.com/myfinance*`, usando `rewriteToOrigin(url: URL, origin: string): URL | 'redirect-slash'`.

- [ ] **Step 1: Escrever o teste pgTAP que falha** em `keepalive.test.sql`: `anon` consegue executar `public.keepalive()` e `pinged_at` muda; `anon` não consegue `select` em `ops.heartbeat` (erro `42501`); `anon` continua sem acesso a `public.profiles`.
- [ ] **Step 2:** Rodar `npx supabase test db`. Esperado: FAIL. Implementar a migration. Rodar de novo. Esperado: PASS.
- [ ] **Step 3** (só se a Task 1 indicou Worker de roteamento): escrever `rewrite.test.ts`:
```ts
it('strips the base and keeps the query', () => {
  expect(rewriteToOrigin(new URL('https://vicentebrenner.com/myfinance/assets/a.js?v=1'),
    'https://myfinance.onrender.com').toString())
    .toBe('https://myfinance.onrender.com/assets/a.js?v=1');
});
it('redirects /myfinance to /myfinance/', () => {
  expect(rewriteToOrigin(new URL('https://vicentebrenner.com/myfinance'),
    'https://myfinance.onrender.com')).toBe('redirect-slash');
});
```
Rodar (`npx vitest run infra/cloudflare`): FAIL. Implementar `rewrite.ts`. Rodar: PASS.
- [ ] **Step 4:** Com o "ok" do Vicente: configurar a rota `vicentebrenner.com/myfinance*` do mesmo jeito que o Churrasdora (ou pelo Worker) e fazer `npx wrangler deploy` em `infra/cloudflare` (login no Cloudflare feito por ele).
- [ ] **Step 5: Escrever o teste de produção** em `tests/smoke/prod.spec.ts`. Roda só sob demanda com `PROD_URL=https://vicentebrenner.com/myfinance/`:
```ts
test('deep link and reload work in production', async ({ page }) => {
  await page.goto(process.env.PROD_URL + 'nao-existe');
  await expect(page.getByText('Página não encontrada')).toBeVisible();
  await page.reload();
  await expect(page.getByText('Página não encontrada')).toBeVisible();
});
test('security and cache headers are present', async ({ request, page }) => {
  const res = await request.get(process.env.PROD_URL!);
  expect(res.headers()['content-security-policy']).toContain("frame-ancestors 'none'");
  expect(res.headers()['strict-transport-security']).toMatch(/max-age=\d+/);
  expect(res.headers()['x-content-type-options']).toBe('nosniff');
  await page.goto(process.env.PROD_URL!);
  const asset = await page.locator('script[type=module]').first().getAttribute('src');
  const a = await request.get(new URL(asset!, process.env.PROD_URL).toString());
  expect(a.headers()['cache-control']).toContain('immutable');
});
```
- [ ] **Step 6:** Rodar `$env:PROD_URL='https://vicentebrenner.com/myfinance/'; npx playwright test tests/smoke --project=desktop`. Esperado: PASS.
- [ ] **Step 7:** Disparar o cron manualmente (`npx wrangler` em modo de teste do `scheduled`, ou esperar a execução diária) e conferir que `pinged_at` mudou em produção e que o uso do banco aparece no painel do Supabase. Isso resolve o **[Verificar]** da seção 5.7.
- [ ] **Step 8: Commit** (quando o Vicente pedir): `feat(infra): add cloudflare routing and supabase keepalive`

---

### Task 12: Documentação e ADRs da Fase 0

**Files:**
- Create: `docs/architecture.md`, `docs/setup.md`, `docs/adr/0001-static-spa-supabase.md`, `0002-financial-rules-in-postgres.md`, `0003-money-in-integer-cents.md`, `0004-subpath-routing-cloudflare.md`, `0005-local-supabase-single-production.md`, `0007-keepalive-cloudflare-cron.md`
- Modify: `docs/deploy.md` (estado final), `README.md`, `README.en.md`, `SITUACAO.md`

- [ ] **Step 1:** Escrever os ADRs no formato contexto, decisão e consequências, com o motivo tirado das seções 4 e 5 da especificação.
- [ ] **Step 2:** `docs/setup.md`: passo a passo no PowerShell do zero (Node, Docker Desktop, `npm ci`, `npx supabase start`, `.env.local`, `npm run dev`). **Teste:** seguir o passo a passo numa pasta limpa (`git clone` local) e chegar ao "olá mundo" rodando.
- [ ] **Step 3:** README em português e inglês: o que é, status "em construção", selos da CI e do CodeQL, link para `vicentebrenner.com/myfinance`, stack e link para `docs/`.
- [ ] **Step 4:** Conferir o critério de pronto da Fase 0 (seção 17.2 da especificação): "olá mundo" com os dois temas no endereço final, F5 em rota interna funcionando, cabeçalhos presentes, CI verde e uma migration aprovada aplicada em produção. Marcar as issues como concluídas no quadro.
- [ ] **Step 5:** Atualizar o `SITUACAO.md` (Fase 0 concluída, próximo passo: plano da Fase 1).
- [ ] **Step 6: Commit** (quando o Vicente pedir): `docs: add architecture, setup, deploy docs and ADRs`
