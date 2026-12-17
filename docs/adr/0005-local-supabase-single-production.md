# 0005. Supabase local + um único projeto de produção

**Status:** aceito (16/12/2026)

## Contexto

O plano grátis do Supabase permite 2 projetos ativos. Um projeto de staging gastaria essa cota.

## Decisão

Desenvolvimento e CI no Supabase local (CLI + Docker). Na nuvem, só produção em `sa-east-1`. Migrations versionadas; migration aplicada nunca é editada. Deploy de migration só com aprovação no Environment `production` do GitHub.

## Consequências

- Testes de banco (pgTAP) e de isolamento pela API rodam em cada PR, sem tocar produção.
- Não existe ambiente intermediário: a aprovação manual é a última barreira.
