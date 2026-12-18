# Regras financeiras

Este documento resume as regras de cálculo do MyFinance (seção 7.1 da especificação) e os cenários que provam que elas estão certas. Cada cenário vira um teste pgTAP em `supabase/tests/database/`. Quem calcula é o banco: React (e, no futuro, Flutter) só mostra o que as funções devolvem.

## Fórmulas do mês M

| Sigla | O que é                | De onde vem                                                                                                       |
| ----- | ---------------------- | ----------------------------------------------------------------------------------------------------------------- |
| R     | Entradas               | receitas recorrentes que valem em M + entradas lançadas em M                                                      |
| F     | Fixos                  | gastos fixos que valem em M, pelo valor planejado do mês (pago ou não)                                            |
| V     | Variável               | soma do considerado de cada categoria em M (Vc): o lançado, ou o total informado se o mês está fechado com ajuste |
| G, S  | Guardado e resgatado   | depósitos e resgates das caixinhas com data em M                                                                  |
| Oc    | Orçamento da categoria | teto de M (0 se não tem)                                                                                          |

- **Sobra realizada** = R − F − V − G + S
- **Sobra prevista** = R − F − Σc max(Oc, Vc) − G + S
- **Valor planejado de um fixo em M** = ajuste "só este mês" de M, senão a versão mais recente com início até M (`recurring_month_amount`).
- **Total comprometido a partir de M** = soma, nos 12 meses de M a M+11 e só até o fim de cada item, do valor planejado de cada gasto fixo naquele mês. Versões futuras ("daqui pra frente") e ajustes "só este mês" já gravados entram no mês em que valem: é o que a pessoa vai pagar de fato.
- **Vence nos próximos 7 dias (Início)** = gastos fixos não pagos do mês atual (e do seguinte, quando os 7 dias viram o mês) com vencimento até hoje + 7 ou atrasados. O estado é por mês (seção 7.3 da spec): um mês passado sem pagamento continua atrasado na tela Fixos daquele mês, e não aparece no Início.

Funções: `month_summary(mês)`, `budget_status(mês)`, `recurring_status(mês)`, `recurring_commitments(mês)`.

## Estado do orçamento

| Estado    | Regra                                      | Texto         |
| --------- | ------------------------------------------ | ------------- |
| `none`    | sem teto no mês                            | Sem orçamento |
| `ok`      | gasto abaixo de 80% do teto (ou sem gasto) | Ok            |
| `warning` | gasto de 80% a 100% do teto                | Atenção       |
| `over`    | gasto acima do teto                        | Passou R$ x   |

## Próximos meses

Sobra prevista dos 6 meses depois do atual, com a mesma `month_summary`: receitas, fixos, parcelas e só os orçamentos já definidos. → `forecast_notifications.test.sql`

## Notificações

Calculadas na hora; só a chave das lidas fica gravada, e alerta lido não volta.

- **Fixo vence em breve:** pendente e vence de hoje até daqui a 3 dias (vale na virada do mês).
- **Fixo atrasado:** não pago, deste mês ou do anterior.
- **Orçamento:** de 80% a 100% do teto, ou acima do teto, no mês atual.
- **Caixinha completa:** saldo ≥ alvo.
- **Caixinha atrás do ritmo:** com prazo e saldo menor que alvo × (meses completos desde a criação ÷ meses da criação ao prazo). Um aviso por mês.
- **Mês anterior não fechado:** teve movimento e não está fechado.

## Cenários

Valores em reais; nos testes, em centavos.

- **Cenário 1.** **"Daqui pra frente" não muda o passado.** Aluguel de 100,00 desde jan/2027. Muda para 120,00 a partir de abril: jan a mar = 100,00, abr em diante = 120,00. Depois muda para 110,00 a partir de fevereiro: jan = 100,00, fev em diante = 110,00. → `recurring_amounts.test.sql`
- **Cenário 2.** **"Só este mês" com 0.** No mesmo aluguel, julho = 0,00 e agosto volta a 110,00. → `recurring_amounts.test.sql`
- **Cenário 3.** **Parcelado 10x.** Notebook de 50,00 em 10x desde jan/2027: em março é a parcela 3 de 10, termina em out/2027 e some em nov/2027. Quitado em jun/2027, some em jul/2027. Comprometido nos 12 meses a partir de jan/2027 = 500,00. → `recurring_amounts.test.sql`, `recurring_status.test.sql`
- **Cenário 4.** **Vencimento dia 31 em fevereiro.** Vence em 28/02/2027 e em 29/02/2028. Sem dia de vencimento, vence no último dia do mês. → `recurring_status.test.sql`
- **Cenário 5.** **Atrasado e pendente na virada do dia em São Paulo.** 10/02 às 02h59 UTC ainda é dia 9 em São Paulo; às 03h00 UTC já é dia 10. Item que vence em 09/02: no dia 9 está pendente, no dia 10 está atrasado. → `recurring_status.test.sql`
- **Cenário 6.** **Lançamento em 31/01 às 23h30 em São Paulo conta em janeiro.** A data gravada é 31/01 (o front calcula o dia em São Paulo); em fevereiro, V não inclui esse gasto. → `month_summary.test.sql`, `src/lib/dates.test.ts`
- **Cenário 7.** **Fechamento com total informado e reabertura.** Jan/2025: Mercado com teto 400,00 e 300,00 lançados, Lazer com 50,00. Fechar informando Mercado = 500,00: V = 550,00 e Mercado passa o teto. Lançar depois mais 100,00 em Mercado e 20,00 em Lazer: V = 570,00 (Mercado fica em 500,00, Lazer confirmado segue ao vivo). Reabrir: V = 470,00 e o 500,00 fica guardado para o próximo fechamento. Nenhum lançamento é alterado. O mês atual não pode ser fechado. → `closing.test.sql`
- **Cenário 8.** **Guardar não é gasto.** Entrada de 5.000,00 em jan/2027 e 500,00 guardados na caixinha: G = 500,00, V = 0, sobra realizada e prevista = 4.500,00, nenhuma categoria com gasto. Resgatar 200,00 em fevereiro: S = 200,00 e a sobra de fevereiro sobe 200,00. → `goals.test.sql`
- **Cenário 9.** **O saldo nunca fica negativo.** Com 300,00 na caixinha, resgatar 300,01 é recusado e 300,00 passa. Apagar um depósito que deixaria o saldo negativo é recusado. Encerrar com saldo resgata tudo na data de hoje e arquiva. Quanto guardar por mês: (alvo − saldo) ÷ meses até o prazo, contando o mês atual, para cima no centavo (1.000,01 em 3 meses = 333,34). → `goals.test.sql`
- **Cenário 10.** **Sobra prevista com categoria estourada.** R = 5.200,00 (receita 5.000,00 + entrada 200,00), F = 1.000,00, Mercado teto 500,00 e gasto 650,00, Lazer teto 500,00 e gasto 200,00, Transporte sem teto e gasto 50,00. Sobra realizada = 5.200 − 1.000 − 900 = 3.300,00. Sobra prevista = 5.200 − 1.000 − (650 + 500 + 50) = 3.000,00. → `month_summary.test.sql`
- **Cenário 11.** **Mesmo id enviado duas vezes cria um lançamento só** (e um fixo só). → `transactions.test.sql`, `recurring_items.test.sql`
- **Cenário 12.** **Apagar fixo de todos os meses e encerrar.** Encerrar em mar/2027 mantém jan a mar e tira de abr em diante. Apagar remove o item, as versões, os ajustes e os pagamentos de todos os meses. → `recurring_items.test.sql`, `recurring_status.test.sql`
