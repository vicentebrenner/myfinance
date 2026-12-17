# 0004. Subcaminho `/myfinance` pelo Cloudflare Worker

**Status:** aceito (17/12/2026)

## Contexto

O app mora em `vicentebrenner.com/myfinance`. O domínio inteiro aponta para o Churrasdora (Web Service no Render), que trata `/churrasdora` dentro do próprio app. Não havia regra nem Worker no Cloudflare.

## Decisão

Worker `myfinance-edge` com as rotas `vicentebrenner.com/myfinance` e `/myfinance/*`, modo **keep**: repassa o mesmo caminho para o Render Static Site, que serve `dist/` com os arquivos em `dist/myfinance/`. O Worker também redireciona `/myfinance` para `/myfinance/` e troca o HSTS do Render (`includeSubdomains; preload`) por `max-age=31536000`.

## Consequências

- O Churrasdora não muda.
- `<serviço>.onrender.com/myfinance/` funciona igual ao domínio, então dá para testar o Render sozinho.
- Limite do Workers Free: 100 mil requisições por dia.
- **Risco aceito [Decidido pelo Vicente em 17/12/2026]:** MyFinance e Churrasdora dividem a mesma origem (`https://vicentebrenner.com`), e o `localStorage` com a sessão do Supabase é por origem. A CSP do Churrasdora permite `'unsafe-inline'`, então uma falha de XSS nele poderia ler a sessão do MyFinance. O Vicente decidiu manter a mesma origem por confiar na segurança do Churrasdora. Se um dia isso mudar, o caminho é `myfinance.vicentebrenner.com` ou tirar o `'unsafe-inline'` do Churrasdora.
