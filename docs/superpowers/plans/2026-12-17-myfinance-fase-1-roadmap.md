# Fase 1 — roteiro em 5 planos

A Fase 1 (seção 15 da especificação) tem subsistemas independentes. Cada plano abaixo entrega software que funciona sozinho, com testes, e vai para produção antes do próximo começar.

| Plano | O que entrega | Depende de |
|---|---|---|
| **1A. Contas e páginas públicas** | Casca do app (rotas públicas e logadas), página pública, Privacidade e Termos, cadastro, login, Google, recuperação de senha, Turnstile, SMTP próprio, Configurações (perfil, tema, sair de todos, excluir conta), `docs/security.md` | Fase 0 |
| **1B. Lançamentos e categorias** | Tabelas `categories` e `transactions`, categorias padrão, Lançar (+), lista de Lançamentos com pesquisa, filtros, ordenação, paginação por cursor, editar, apagar e desfazer, idempotência por `id` | 1A |
| **1C. Fixos e receitas** | Itens recorrentes (3 tipos), versões "daqui pra frente", "só este mês", parcelados "3 de 10", pago/pendente/atrasado, encerrar e apagar, total comprometido, telas Fixos e Receitas | 1B |
| **1D. Orçamento, Início e primeiro acesso** | Orçamento por categoria e copiar do mês anterior, `month_summary` e `budget_status`, Início (sobra prevista, entra e sai, comparação, vencimentos), primeiro acesso em 3 passos, `docs/financial-rules.md` com os cenários 1 a 6, 10 a 12 | 1C |
| **1E. Demonstração, exportação e lançamento** | Login anônimo, `seed_demo_data()`, limites e limpeza de 24 h, banner, exportar CSV e ZIP, revisão de acessibilidade e desempenho, README e prints, v1.0 | 1D |

## Regras que valem para os 5

- Sem PR: commit e push direto na `main`, depois de rodar lint, typecheck, testes e build no PC (decisão do Vicente em 17/12/2026). Migrations continuam com aprovação no Environment `production`.
- Toda tabela nova: RLS `own_rows`, `revoke all from anon`, grants por coluna para `authenticated` (lição da revisão da Fase 0), teste pgTAP de isolamento e teste de isolamento pela API.
- Toda tela com dados: estados carregando, vazio, erro com "Tentar de novo" e sem conexão (seção 11).
- Dinheiro em centavos, datas de São Paulo (`src/lib/money.ts`, `src/lib/dates.ts`).
- Cada plano só começa depois que o anterior está em produção e o Vicente viu funcionando.
