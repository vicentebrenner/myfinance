# Deploy

> Rascunho da Fase 0. O estado final entra na Task 12.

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
