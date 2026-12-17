# Testes

| Camada        | Ferramenta                       | Onde                         | O que cobre                                                                                  |
| ------------- | -------------------------------- | ---------------------------- | -------------------------------------------------------------------------------------------- |
| Unitário      | Vitest + Testing Library (jsdom) | `src/**/*.test.ts(x)`        | Dinheiro, datas, CSV, textos de estado, formulários e telas com o Supabase simulado          |
| Banco         | pgTAP                            | `supabase/tests/database`    | RLS e isolamento A×B de cada tabela, regras financeiras, limites e limpeza da demonstração   |
| API           | Vitest + supabase-js             | `tests/api`                  | Dois usuários reais no Supabase local: um não lê nem muda nada do outro                      |
| Ponta a ponta | Playwright + axe                 | `tests/e2e`                  | Fluxos completos no celular e no computador, acessibilidade de todas as telas nos dois temas |
| Qualidade     | Lighthouse CI                    | `lighthouserc.json`          | Desempenho e acessibilidade ≥ 90 (mediana de 3 medições, build `mock`)                       |
| Qualidade     | Lighthouse (Node)                | `scripts/lighthouse-app.mjs` | O mesmo no Início logado, com os dados da demonstração (depois do e2e, no Supabase local)    |
| Produção      | Playwright                       | `tests/smoke`                | Fumaça depois do deploy (`npm run test:prod`)                                                |

## Rodar

Com o Docker aberto e `npx supabase start`:

```powershell
npm run lint; npm run typecheck; npm run format:check
npm test
npm run db:test; npm run db:lint
npm run test:api
npm run test:e2e
npm run build; npm run check:bundle
npm run lighthouse
npm run lighthouse:app   # depois do test:e2e (usa o build em dist/)
```

A CI roda tudo isso em cada push na `main`; o deploy só sai com tudo verde.

## Convenções

- Teste antes do código: o teste falha primeiro, depois passa.
- E-mails de confirmação no e2e e na API vêm do Mailpit local.
- Valores em reais nos testes usam `formatBRL`, que tem espaço inquebrável.
- Prints e dados de teste são sempre fictícios.
