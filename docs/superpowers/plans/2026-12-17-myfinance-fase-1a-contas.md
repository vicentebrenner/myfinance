# MyFinance Fase 1A — Contas e páginas públicas — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Qualquer pessoa consegue abrir a página pública, criar conta (e-mail e senha ou Google), confirmar o e-mail, entrar, recuperar a senha, mudar nome e tema, sair de todos os dispositivos e excluir a conta, em produção.

**Architecture:** A SPA ganha duas cascas: pública (página inicial, Privacidade, Termos, telas de autenticação) e logada (Início provisório e Mais/Configurações), com rotas carregadas sob demanda. A sessão vem do `supabase-js` (PKCE) por um `AuthProvider`. Exclusão de conta é uma função SQL `SECURITY DEFINER`. Turnstile protege cadastro, login e recuperação; o e-mail sai pelo SMTP do Resend.

**Tech Stack:** React 19, React Router 8 (`createBrowserRouter`, `lazy`), TanStack Query, Zod, `@supabase/supabase-js` 2, Tailwind 4, Vitest + Testing Library, Playwright, pgTAP, Supabase local com Mailpit.

**Spec:** `docs/superpowers/specs/2026-12-16-myfinance-design.md` (seções 6, 7.14, 7.15, 11, 12 e 13). Roteiro: `docs/superpowers/plans/2026-12-17-myfinance-fase-1-roadmap.md`.

## Global Constraints

- Interface toda em pt-BR. Código, commits (Conventional Commits) e nomes técnicos em inglês.
- Sem PR: commit e push direto na `main` só depois de `npm run lint; npm run typecheck; npm run format:check; npm test; npm run db:test; npm run test:api; npm run test:e2e; npm run build; npm run check:bundle` passarem no PC.
- Senha: mínimo 8 caracteres, com letras e números (`letters_digits`).
- URLs de autenticação: Site URL `https://vicentebrenner.com/myfinance/`; redirects `https://vicentebrenner.com/myfinance/**` e `http://localhost:5173/myfinance/**`; retorno em `/myfinance/auth/callback` (Google e confirmação) e `/myfinance/redefinir-senha` (recuperação).
- Nenhuma chave secreta no repositório, no bundle ou nos logs. Segredos de Turnstile, SMTP e Google ficam só no painel do Supabase. No site só vão `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` e `VITE_TURNSTILE_SITE_KEY`.
- CSP atual sem `'unsafe-inline'`; nada de `dangerouslySetInnerHTML` nem estilo inline.
- JS inicial até 170 KB gzip (`npm run check:bundle`).
- Toda tela com dados: carregando, vazio, erro com "Tentar de novo" e sem conexão.
- Grants por coluna: `authenticated` só atualiza `profiles(display_name, theme, onboarding_done)`.
- Ações em contas externas (Resend, DNS, Google Cloud, painel do Supabase, Render) são feitas com o Vicente logado no navegador integrado; criar conta, aceitar termos e mudar DNS pedem o "ok" dele. Senhas, códigos e chaves ele mesmo cola.

## Review Focus

1. **Link de confirmação ou de recuperação aberto em outro aparelho ou depois de expirar:** a pessoa vê "Este link expirou ou já foi usado" com um botão para pedir outro, nunca uma tela em branco. Teste: Task 4, `auth.spec.ts` "expired link".
2. **Tentar entrar sem ter confirmado o e-mail:** mensagem clara "Confirme seu e-mail" com "Reenviar e-mail", não "credenciais inválidas". Teste: Task 4.
3. **Rota logada aberta sem sessão (F5 em `/myfinance/inicio` depois de sair):** vai para `/entrar` e, depois de entrar, volta para onde estava. Teste: Task 2, `RequireAuth.test.tsx`, e Task 4 no Playwright.
4. **Excluir conta não pode apagar dados de outra pessoa nem deixar sobras:** só `auth.uid()` e cascata completa. Teste: Task 6, `delete_my_account.test.sql`.
5. **Erro de rede no meio do login (Supabase fora ou sem internet):** mensagem "Sem conexão. Tente de novo." e o formulário não perde o que foi digitado. Teste: Task 3, `authErrors.test.ts`.

---

### Task 1: Configuração do Auth local e grants por coluna em `profiles`

**Files:**
- Modify: `supabase/config.jsonc` (`auth.site_url` `http://localhost:5173/myfinance/`, `additional_redirect_urls` `["http://localhost:5173/myfinance/**", "http://localhost:4173/myfinance/**"]`, `minimum_password_length` 8, `password_requirements` `letters_digits`, `auth.email.enable_confirmations` `true`)
- Create: `supabase/migrations/<timestamp>_profiles_column_grants.sql`
- Modify: `supabase/tests/database/profiles.test.sql`

**Interfaces:**
- Produces: `authenticated` com `select` em `profiles` e `update (display_name, theme, onboarding_done)`; sem `insert`, `delete`, `truncate`, `references`, `trigger`.

- [ ] **Step 1: Teste que falha** em `profiles.test.sql` (aumentar o `plan`): como A, `update public.profiles set created_at = now()` lança `42501`; `select has_table_privilege('authenticated','public.profiles','TRUNCATE')` é `false`; `update ... set display_name = 'Ana'` continua funcionando para a própria linha.
- [ ] **Step 2:** `npx supabase test db`. Esperado: FAIL nos dois primeiros.
- [ ] **Step 3:** Migration: `revoke all on public.profiles from authenticated; grant select on public.profiles to authenticated; grant update (display_name, theme, onboarding_done) on public.profiles to authenticated;`
- [ ] **Step 4:** `npx supabase db reset; npx supabase test db; npx supabase db lint --fail-on error; npm run test:api`. Esperado: PASS.
- [ ] **Step 5:** Commit `feat(db): restrict profile updates to editable columns` e push.

---

### Task 2: Casca do app, sessão e rotas protegidas

**Files:**
- Create: `src/app/AuthProvider.tsx`, `src/app/useSession.ts`, `src/app/RequireAuth.tsx`, `src/app/RequireAuth.test.tsx`, `src/app/layouts/PublicLayout.tsx`, `src/app/layouts/AppLayout.tsx`, `src/app/queryClient.ts`, `src/pages/Home.tsx` (Início provisório: "Olá, {nome}" e "Em construção")
- Modify: `src/app/router.tsx`, `src/main.tsx`, `src/app/App.test.tsx`, `src/lib/supabase.ts`

**Interfaces:**
- Produces:
  - `useSession(): { session: Session | null; loading: boolean }` (lê `supabase.auth.getSession()` e assina `onAuthStateChange`).
  - `<RequireAuth>`: sem sessão → `<Navigate to="/entrar" state={{ from: location }} replace />`; com `loading` → esqueleto.
  - Rotas (todas sob `basename /myfinance`, páginas com `lazy`): públicas `/`, `/entrar`, `/criar-conta`, `/recuperar-senha`, `/redefinir-senha`, `/auth/callback`, `/privacidade`, `/termos`; logadas `/inicio`, `/mais`; `*` → `NotFound`.
  - `/` com sessão → `/inicio`.
  - `createAppRouter(opts?: { session?: Session | null })` aceita sessão injetada só nos testes.

- [ ] **Step 1: Testes que falham** em `RequireAuth.test.tsx`: sem sessão, `/myfinance/inicio` renderiza a tela de entrar; com sessão falsa, renderiza "Olá"; `/myfinance/` com sessão vai para `/inicio`. Atualizar `App.test.tsx` para a nova página pública (heading "MyFinance").
- [ ] **Step 2:** `npx vitest run src/app`. Esperado: FAIL.
- [ ] **Step 3:** Implementar. `npm install @tanstack/react-query zod`. `AppLayout`: topo com o nome (wordmark) e navegação (Início, Mais); no celular, barra inferior. `PublicLayout`: topo com logo, Entrar e Criar conta. `ThemeToggle` sai do topo da página pública e vai para Configurações (Task 6).
- [ ] **Step 4:** `npx vitest run; npm run build; npm run check:bundle`. Esperado: PASS e total abaixo de 170 KB. Se passar, registrar o tamanho no ledger.
- [ ] **Step 5:** Commit `feat(app): add public and signed-in shells with protected routes` e push.

---

### Task 3: Telas de entrar, criar conta, recuperar e redefinir senha

**Files:**
- Create: `src/features/auth/schemas.ts`, `src/features/auth/schemas.test.ts`, `src/features/auth/authErrors.ts`, `src/features/auth/authErrors.test.ts`, `src/pages/auth/SignIn.tsx`, `SignUp.tsx`, `ForgotPassword.tsx`, `ResetPassword.tsx`, `AuthCallback.tsx`, `src/components/Field.tsx`, `src/components/Button.tsx`, `src/components/Alert.tsx`

**Interfaces:**
- Produces:
  - `signInSchema`, `signUpSchema` (nome 1–60, e-mail, senha ≥ 8 com letra e número, confirmação igual, aceite dos Termos obrigatório), `emailSchema`, `newPasswordSchema`.
  - `authErrorMessage(error: unknown): string` em pt-BR. Mapeia pelo `code` do Supabase: `invalid_credentials` → "E-mail ou senha incorretos."; `email_not_confirmed` → "Confirme seu e-mail para entrar."; `user_already_exists` → "Já existe uma conta com esse e-mail."; `weak_password` → "Senha fraca: use 8 caracteres ou mais, com letras e números."; `over_email_send_rate_limit` e `over_request_rate_limit` → "Muitas tentativas. Espere um pouco e tente de novo."; `captcha_failed` → "Não foi possível verificar que você é humano. Tente de novo."; `otp_expired` → "Este link expirou ou já foi usado."; `TypeError`/`AuthRetryableFetchError` → "Sem conexão. Tente de novo."; resto → "Algo deu errado. Tente de novo."

- [ ] **Step 1: Testes que falham:** `schemas.test.ts` (senha `abcdefgh` e `12345678` recusadas, `abc12345` aceita; confirmação diferente recusada com a mensagem "As senhas não são iguais."; Termos obrigatórios) e `authErrors.test.ts` (cada `code` acima; um `TypeError('Failed to fetch')` dá "Sem conexão. Tente de novo.").
- [ ] **Step 2:** `npx vitest run src/features/auth`. Esperado: FAIL.
- [ ] **Step 3:** Implementar schemas, erros e telas.
  - Entrar: e-mail, senha, "Esqueci minha senha", "Entrar com Google", link para Criar conta. Em `email_not_confirmed`, mostra "Reenviar e-mail" (`supabase.auth.resend({ type: 'signup', email })`). Depois de entrar, volta para `location.state.from` ou `/inicio`.
  - Criar conta: `signUp` com `options.data.display_name` e `emailRedirectTo: ${origin}/myfinance/auth/callback`. Sucesso → tela "Enviamos um link para {e-mail}".
  - Recuperar: `resetPasswordForEmail(email, { redirectTo: ${origin}/myfinance/redefinir-senha })`. Sempre responde "Se existir uma conta com esse e-mail, enviamos um link" (não revela se a conta existe).
  - Redefinir: `updateUser({ password })` com a sessão de recuperação; sem sessão válida → "Este link expirou ou já foi usado" com "Pedir outro link".
  - Callback: troca o `code` com `exchangeCodeForSession`; erro → mesma mensagem de link expirado; sucesso → `/inicio`.
  - Erro mantém o que foi digitado (menos a senha). Botão fica desabilitado enquanto envia.
- [ ] **Step 4:** `npx vitest run`. Esperado: PASS.
- [ ] **Step 5:** `handle_new_user` passa a gravar `display_name` de `new.raw_user_meta_data->>'display_name'` (cortado em 60). Migration nova + teste pgTAP (usuário criado com `raw_user_meta_data = '{"display_name":"Ana"}'` → perfil com "Ana").
- [ ] **Step 6:** Commit `feat(auth): add sign-in, sign-up and password recovery screens` e push.

---

### Task 4: Fluxo de conta ponta a ponta (Playwright + Mailpit)

**Files:**
- Create: `tests/e2e/auth.spec.ts`, `tests/e2e/mailpit.ts`
- Modify: `playwright.config.ts` (`webServer` lê o `.env.local`), `.github/workflows/ci.yml` (job `e2e` sobe o Supabase sem excluir `gotrue`, `kong`, `postgrest` e `mailpit`, grava o `.env.local` e roda o build com ele)

**Interfaces:**
- Produces: `latestLinkFor(email: string): Promise<string>` em `mailpit.ts`: lê `http://127.0.0.1:54324/api/v1/search?query=to:{email}` e devolve o primeiro link do e-mail mais recente.

- [ ] **Step 1: Escrever os testes** (celular e computador, e-mail único por teste com `crypto.randomUUID()`):
  - cadastro → e-mail → link → cai em `/inicio` com "Olá, Ana";
  - entrar antes de confirmar → "Confirme seu e-mail para entrar." e botão "Reenviar e-mail";
  - recuperar senha → link → nova senha → entrar com a nova senha funciona e a antiga não;
  - link de confirmação usado duas vezes → "Este link expirou ou já foi usado";
  - F5 em `/myfinance/inicio` sem sessão → `/entrar`; depois de entrar, volta para `/inicio`;
  - sair → página pública.
- [ ] **Step 2:** `npx supabase start; npm run test:e2e`. Esperado: PASS nos dois projetos. Se falhar, corrigir o código das Tasks 2 e 3, não o teste.
- [ ] **Step 3:** Commit `test(auth): cover sign-up, confirmation, recovery and guards end to end` e push. Conferir a CI verde na `main`.

---

### Task 5: Turnstile

**Files:**
- Create: `src/features/auth/Turnstile.tsx`, `src/features/auth/useCaptcha.ts`
- Modify: `SignIn.tsx`, `SignUp.tsx`, `ForgotPassword.tsx`, `.env.example`, `render.yaml` (`VITE_TURNSTILE_SITE_KEY` com `sync: false`)

**Interfaces:**
- Produces: `useCaptcha(): { token: string | null; reset(): void; widget: ReactNode }`. Sem `VITE_TURNSTILE_SITE_KEY` (local e CI), `widget` é `null` e `token` é `undefined`, e o Supabase local não exige captcha. Com a chave, carrega `https://challenges.cloudflare.com/turnstile/v0/api.js` por `<script>` criado em código (sem inline), modo gerenciado, e passa `options.captchaToken` em `signUp`, `signInWithPassword` e `resetPasswordForEmail`. Depois de cada tentativa, `reset()`.

- [ ] **Step 1: Teste que falha** (`useCaptcha.test.tsx`): sem a variável, `widget` é `null`; com a variável e `window.turnstile` falso, o callback guarda o token e `reset()` o limpa.
- [ ] **Step 2:** `npx vitest run src/features/auth`. Esperado: FAIL. Implementar. Esperado: PASS.
- [ ] **Step 3 (com o Vicente):** no Cloudflare, criar o widget Turnstile para `vicentebrenner.com` (modo gerenciado). Ele cola a chave do site no Render (`VITE_TURNSTILE_SITE_KEY`) e a chave secreta no Supabase (Authentication → Attack Protection → Captcha, provedor Turnstile).
- [ ] **Step 4:** Commit `feat(auth): protect auth forms with turnstile` e push. Depois do deploy, entrar em produção e conferir no console que a CSP não bloqueou nada.

---

### Task 6: Configurações (perfil, tema, sair de todos, excluir conta)

**Files:**
- Create: `supabase/migrations/<timestamp>_delete_my_account.sql`, `supabase/tests/database/delete_my_account.test.sql`, `src/pages/Settings.tsx`, `src/features/profile/useProfile.ts`, `src/features/account/DeleteAccountDialog.tsx`, `tests/api/delete_account.isolation.test.ts`, `tests/e2e/settings.spec.ts`
- Modify: `src/app/theme.ts` (tema salvo também em `profiles.theme`), `src/app/ThemeToggle.tsx`

**Interfaces:**
- Produces:
  - `public.delete_my_account(): void`: `SECURITY DEFINER`, `set search_path = ''`, `delete from auth.users where id = auth.uid()`; erro se `auth.uid()` for nulo. `EXECUTE` só para `authenticated`.
  - `useProfile()`: TanStack Query de `profiles` (`display_name`, `theme`) e `updateProfile({ display_name?, theme? })`.

- [ ] **Step 1: Testes que falham:**
  - pgTAP: como A, `delete_my_account()` apaga A de `auth.users` e o perfil de A; B continua intacto; `anon` não executa (`42501`); com `request.jwt.claims` sem `sub`, a função lança erro.
  - API: B chama `rpc('delete_my_account')` e só a conta de B some (A ainda entra).
  - Playwright: mudar o nome reflete no Início; tema Escuro persiste em outro navegador depois de entrar (vem de `profiles.theme`); "Sair de todos os dispositivos" derruba uma segunda sessão aberta (outro contexto vira página pública ao recarregar); excluir conta exige digitar "EXCLUIR", e depois o login com aquele e-mail falha.
- [ ] **Step 2:** `npx supabase test db; npm run test:api; npm run test:e2e`. Esperado: FAIL.
- [ ] **Step 3:** Implementar a migration, `Settings` (seções: Perfil com nome e e-mail só leitura; Aparência com o tema; Conta com Sair, Sair de todos os dispositivos `signOut({ scope: 'global' })`, Excluir conta; links para Privacidade e Termos) e o diálogo acessível (foco preso, `Esc` fecha).
- [ ] **Step 4:** Rodar de novo. Esperado: PASS. Se o Supabase recusar `delete from auth.users` pela função, registrar como Ruling e trocar por uma Edge Function com a API de admin (seção 6 da especificação), com o teste igual.
- [ ] **Step 5:** Commit `feat(account): add settings with global sign-out and account deletion` e push.

---

### Task 7: Página pública, Privacidade e Termos

**Files:**
- Create: `src/pages/Landing.tsx`, `src/pages/Privacy.tsx`, `src/pages/Terms.tsx`, `tests/e2e/public.spec.ts`

- [ ] **Step 1: Testes que falham** (Playwright): a página pública mostra o que o app faz, "Criar conta" leva a `/criar-conta`, "Entrar" leva a `/entrar`, e os links do rodapé abrem Privacidade e Termos; as três páginas têm um `h1` e passam no `@axe-core/playwright` sem violações sérias.
- [ ] **Step 2:** `npm run test:e2e`. Esperado: FAIL. `npm install -D @axe-core/playwright`.
- [ ] **Step 3:** Implementar. Página pública: o que o app faz em 3 blocos (ver a sobra do mês, controlar fixos e parcelados, orçamento por categoria), botões Criar conta e Entrar, rodapé com Privacidade, Termos e GitHub. "Testar sem conta" fica para o plano 1E. Privacidade e Termos em linguagem simples, com o conteúdo da seção 7.14: dados guardados, onde (Supabase, São Paulo), por quanto tempo, que não são vendidos nem compartilhados, como exportar (a partir da v1.0) e excluir, contato `contato@vicentebrenner.com` **[Verificar com o Vicente qual e-mail de contato usar]**, e data da versão.
- [ ] **Step 4:** `npm run test:e2e; npm run lighthouse`. Esperado: PASS e notas ≥ 90.
- [ ] **Step 5:** Commit `feat(public): add landing, privacy and terms pages` e push.

---

### Task 8: Produção — URLs, SMTP, Google e modelos de e-mail

Ações externas, com o Vicente logado. Nada aqui vai para o repositório além da documentação.

- [ ] **Step 1:** Supabase produção → Authentication → URL Configuration: Site URL e Redirect URLs das Global Constraints. Password: mínimo 8, `letters_digits`. Email: confirmação ligada.
- [ ] **Step 2 (com "ok" para criar conta):** Resend: conta grátis, domínio `mail.vicentebrenner.com`. **Com "ok" para mudar DNS:** adicionar no Cloudflare os registros SPF, DKIM e DMARC que o Resend mostrar (só no subdomínio `mail`, sem tocar nos registros do Churrasdora). Esperar "Verified".
- [ ] **Step 3:** O Vicente cria a chave de API do Resend e cola no Supabase → Authentication → SMTP (host `smtp.resend.com`, porta 465, usuário `resend`, remetente `no-reply@mail.vicentebrenner.com`, nome "MyFinance"). Limite de envio do Auth: 30 por hora.
- [ ] **Step 4:** Modelos de e-mail em pt-BR (confirmação, recuperação, troca de e-mail) colados no painel; o texto fica versionado em `docs/email-templates/`.
- [ ] **Step 5:** Google Cloud: o Vicente cria o projeto e o cliente OAuth (tela de consentimento "MyFinance", domínio `vicentebrenner.com`, URL de retorno `https://nlecgmzfnfcbsbgouxsi.supabase.co/auth/v1/callback`) e cola o Client ID e o Secret no Supabase → Providers → Google.
- [ ] **Step 6:** Teste manual em produção com um e-mail do Vicente: criar conta, receber o e-mail do Resend em pt-BR, confirmar, sair, entrar com Google, recuperar senha, excluir a conta de teste. Registrar o resultado no ledger.
- [ ] **Step 7:** Escrever `docs/security.md` (seção 12: o que acontece se alguém pegar a chave pública, montar requisição na mão, tentar ver dados de outro, abusar dos formulários; e o risco da origem compartilhada, ADR 0004). Atualizar `docs/deploy.md` (SMTP, Google, Turnstile) e o `SITUACAO.md`. Commit `docs: add security model and auth setup` e push.
