# Segurança

Modelo de ameaças do MyFinance: o que um atacante consegue tentar e o que bloqueia cada caso.

## O que é público

O site é estático. No bundle vão só a URL do Supabase, a chave pública (`anon`/publishable) e a site key do Turnstile. Nenhuma delas dá acesso a dado de ninguém sozinha. O build falha se achar algo com cara de segredo no `dist/` (`scripts/check-dist-secrets.mjs`).

## Casos

| Ameaça                                         | O que bloqueia                                                                                                                                                                                                                                                          |
| ---------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Alguém pega a chave pública                    | Ela é pública de propósito. Sem sessão, o papel é `anon`, que não lê nem escreve nenhuma tabela; só chama `keepalive()`, que não toca em dado de usuário.                                                                                                               |
| Requisição montada na mão (curl, Postman)      | O banco decide, não o site: RLS em toda tabela, grants por coluna (`profiles` só deixa mudar `display_name`, `theme`, `onboarding_done`) e funções `SECURITY DEFINER` com `search_path ''` que checam `auth.uid()`.                                                     |
| Ver ou mudar dados de outro usuário            | Políticas RLS por `user_id = auth.uid()`. Testado no pgTAP (`supabase/tests/database`) e com dois usuários reais na API (`tests/api`).                                                                                                                                  |
| Excluir a conta de outra pessoa                | `delete_my_account()` não recebe id: apaga só `auth.uid()`. Execução negada para `anon`.                                                                                                                                                                                |
| Abuso dos formulários (cadastro, login, senha) | Turnstile no cadastro, login e recuperação; o Supabase recusa pedido sem token (`captcha_failed`, verificado em produção em 17/12/2026). Limites de taxa do Supabase Auth e e-mail obrigatório confirmado antes do primeiro login.                                      |
| Senha fraca ou vazada                          | Mínimo 8 caracteres com letras e números. A checagem de senha vazada é do plano Pro do Supabase: fica de fora.                                                                                                                                                          |
| Link de e-mail roubado ou reaproveitado        | Fluxo PKCE: o link só troca o código no mesmo navegador que pediu. Redirect só para `https://vicentebrenner.com/myfinance/**`.                                                                                                                                          |
| Sessão roubada em outro aparelho               | "Sair de todos os dispositivos" revoga os refresh tokens; ao abrir, o app valida a sessão com `getUser()` e sai se ela foi revogada.                                                                                                                                    |
| XSS no MyFinance                               | CSP estrita (sem `unsafe-inline`, scripts só do próprio site e do Turnstile), React sem `dangerouslySetInnerHTML`, `frame-ancestors 'none'`.                                                                                                                            |
| XSS no Churrasdora lendo a sessão do MyFinance | **Risco aceito** (ADR 0004): os dois dividem a origem `https://vicentebrenner.com`, e a sessão fica no `localStorage` dessa origem. A CSP do Churrasdora aceita `'unsafe-inline'`. Saída se o risco mudar: subdomínio `myfinance.vicentebrenner.com` ou CSP estrita lá. |
| Segredo vazado no repositório ou no deploy     | Segredos só no Environment `production` do GitHub, no painel do Supabase/Render/Cloudflare e em `.env.local` (fora do git). O deploy não roda `npm ci` perto dos segredos.                                                                                              |

## O que não está coberto

- Sem backup automático no plano grátis do Supabase: dump manual (veja `deploy.md`).
- E-mails novos podem cair no spam enquanto o domínio ganha reputação (SPF, DKIM e DMARC estão configurados).
