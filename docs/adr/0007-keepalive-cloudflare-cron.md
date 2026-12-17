# 0007. Keep-alive pelo Cron do Cloudflare

**Status:** aceito (17/12/2026)

## Contexto

O Supabase grátis pausa o projeto depois de 7 dias com pouca atividade. Um cron do GitHub Actions para sozinho depois de 60 dias sem commits em repositório público.

## Decisão

Cron Trigger diário (`0 9 * * *`, 6h em Brasília) no mesmo Worker do roteamento, chamando `public.keepalive()`. A função faz uma escrita real em `ops.heartbeat` e é a única coisa que o papel `anon` pode executar.

## Consequências

- Não depende de commits nem de visitas.
- A chave usada é a pública (anon), guardada como secret do Worker.
