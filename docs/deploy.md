# Deploy

## Como o Churrasdora está hoje (verificado em 16/12/2026, só leitura)

- **Cloudflare (`vicentebrenner.com`, plano Free):** nenhuma Redirect, Rewrite, Origin, Configuration ou Transform Rule. Nenhuma invocação de Worker nas últimas 24 h.
- O domínio inteiro aponta (DNS com proxy) para o **Web Service do Churrasdora no Render**. A resposta vem com `x-render-origin-server: Kestrel` (ASP.NET).
- O próprio app do Churrasdora serve `/churrasdora/` e redireciona `/` → `/churrasdora/` (302). Ou seja, o subcaminho é tratado **dentro do app**, não no Cloudflare.

## Decisão para o MyFinance

- **`ROUTING_MODE = keep`.** Um **Cloudflare Worker** com a rota `vicentebrenner.com/myfinance*`:
  - redireciona `/myfinance` → `/myfinance/`;
  - repassa o pedido **com o mesmo caminho** para o Render Static Site (`<serviço>.onrender.com/myfinance/...`);
  - é o mesmo Worker do Cron de keep-alive (seção 5.7 da especificação).
- A rota do Worker tem prioridade sobre a origem, então o Churrasdora continua igual.
- O Vite gera os arquivos em `dist/myfinance/` (`base: '/myfinance/'`) e o Render publica `dist/`. Assim o próprio `onrender.com/myfinance/` funciona igual ao domínio, e dá para testar antes do Cloudflare.
- No Render (`render.yaml`): rewrite `/myfinance/*` → `/myfinance/index.html` (F5 em rota interna; não vale quando o arquivo existe), redirect `/` → `/myfinance/` e os cabeçalhos de segurança.
- Limite do Workers Free: 100 mil requisições por dia.

## Estado atual (17/12/2026)

| Peça                    | Onde                                                                                                                                                                                                                                            |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Site                    | Render Static Site `myfinance` (`myfinance-cumh.onrender.com`), Blueprint `render.yaml`, deploy automático desligado                                                                                                                            |
| Roteamento e keep-alive | Worker `myfinance-edge` (`infra/cloudflare`), publicado com `npm run edge:deploy`                                                                                                                                                               |
| Conferência do pg_cron  | Workflow `cron-health.yml`, todo dia: falha (e o GitHub manda e-mail) se a limpeza da demonstração falhou ou parou                                                                                                                              |
| Banco                   | Supabase `myfinance`, organização própria, `sa-east-1`, plano Free                                                                                                                                                                              |
| Segredos do deploy      | Environment `production` do GitHub: `SUPABASE_ACCESS_TOKEN`, `SUPABASE_DB_PASSWORD`, `SUPABASE_PROJECT_REF`, `RENDER_DEPLOY_HOOK_URL`                                                                                                           |
| Segredo do Worker       | `SUPABASE_ANON_KEY` (chave pública), no painel do Cloudflare                                                                                                                                                                                    |
| E-mail do Auth          | SMTP do Resend (`smtp.resend.com:465`, remetente `no-reply@vicentebrenner.com`), chave no painel do Supabase; textos em `docs/email-templates`                                                                                                  |
| Login com Google        | Projeto `myfinance-518016` no Google Cloud (cliente Web); Client ID e Secret no Supabase → Providers → Google; o mesmo Client ID em `VITE_GOOGLE_CLIENT_ID` no Render (botão oficial do Google, origem `https://vicentebrenner.com` autorizada) |
| Turnstile               | Widget no Cloudflare; site key em `VITE_TURNSTILE_SITE_KEY` no Render, secret key no Supabase → Attack Protection                                                                                                                               |

## Como sai um deploy

1. Commit com as checagens locais passando vai direto para a `main`.
2. A CI roda de novo na `main`; quando passa, o workflow **Deploy** roda sozinho.
3. Sem aprovação manual: o Environment `production` só aceita deploy da `main`.
4. O job roda `supabase db push --remote --yes` e, só se der certo, chama o deploy hook do Render.
5. O Render limpa o CDN dele a cada deploy. O Worker troca o `s-maxage=300` do HTML por `no-cache` e não repassa cookies do domínio para o Render nem do Render para o navegador. O Worker só muda com `npm run edge:deploy`.

## Cuidados

- O token do Supabase vence: quando o deploy falhar no `supabase link`, gere outro e troque o segredo.
- Migration aplicada nunca é editada: correção é uma migration nova.
- Backup: o plano Free não tem backup automático. Fazer `supabase db dump` manual uma vez por mês.
- Pessoa perdeu o app autenticador: ela precisa escrever do e-mail da conta. Depois de confirmar que é ela, apagar o fator no SQL Editor: `delete from auth.mfa_factors where user_id = (select id from auth.users where email = '...')`.
- A checagem das duas etapas é uma configuração do papel `authenticator`, que não vai no `db dump`. Ao restaurar num projeto novo, conferir com `select rolconfig from pg_roles where rolname = 'authenticator'`.
