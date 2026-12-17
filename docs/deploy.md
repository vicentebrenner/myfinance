# Deploy

> Rascunho da Fase 0. O estado final entra na Task 12.

## Como o Churrasdora está hoje (verificado em 16/12/2026, só leitura)

- **Cloudflare (`vicentebrenner.com`, plano Free):** nenhuma Redirect, Rewrite, Origin, Configuration ou Transform Rule. Nenhuma invocação de Worker nas últimas 24 h.
- O domínio inteiro aponta (DNS com proxy) para o **Web Service do Churrasdora no Render**. A resposta vem com `x-render-origin-server: Kestrel` (ASP.NET).
- O próprio app do Churrasdora serve `/churrasdora/` e redireciona `/` → `/churrasdora/` (302). Ou seja, o subcaminho é tratado **dentro do app**, não no Cloudflare.

## Decisão para o MyFinance

- **`ROUTING_MODE = strip`.** Um **Cloudflare Worker** com a rota `vicentebrenner.com/myfinance*`:
  - redireciona `/myfinance` → `/myfinance/`;
  - tira o prefixo `/myfinance` e repassa para `myfinance.onrender.com` (Render Static Site);
  - é o mesmo Worker do Cron de keep-alive (seção 5.7 da especificação).
- A rota do Worker tem prioridade sobre a origem, então o Churrasdora continua igual.
- O build fica em `dist/` (raiz do site no Render) com `base: '/myfinance/'`. No Render, rewrite de `/*` para `/index.html` para o F5 em rota interna.
- Limite do Workers Free: 100 mil requisições por dia.
