# Regras financeiras

Quem calcula é o banco; o site só mostra o resultado. Cada regra tem teste em `supabase/tests/database`.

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
- **Vence nos próximos 7 dias (Início)** = gastos fixos não pagos do mês atual (e do seguinte, quando os 7 dias viram o mês) com vencimento até hoje + 7 ou atrasados. O estado é por mês: um mês passado sem pagamento continua atrasado na tela Fixos daquele mês, e não aparece no Início.

Funções: `month_summary(mês)`, `budget_status(mês)`, `recurring_status(mês)`, `recurring_commitments(mês)`.

## Estado do orçamento

| Estado    | Regra                                      | Texto         |
| --------- | ------------------------------------------ | ------------- |
| `none`    | sem teto no mês                            | Sem orçamento |
| `ok`      | gasto abaixo de 80% do teto (ou sem gasto) | Ok            |
| `warning` | gasto de 80% a 100% do teto                | Atenção       |
| `over`    | gasto acima do teto                        | Passou R$ x   |

## Próximos meses

Sobra prevista dos 6 meses depois do atual, com a mesma `month_summary`: receitas, fixos, parcelas e só os orçamentos já definidos.

## Notificações

Calculadas na hora; só a chave das lidas fica gravada, e alerta lido não volta.

- **Fixo vence em breve:** pendente e vence de hoje até daqui a 3 dias (vale na virada do mês).
- **Fixo atrasado:** não pago, deste mês ou do anterior.
- **Orçamento:** de 80% a 100% do teto, ou acima do teto, no mês atual.
- **Caixinha completa:** saldo ≥ alvo.
- **Caixinha atrás do ritmo:** com prazo e saldo menor que alvo × (meses completos desde a criação ÷ meses da criação ao prazo). Um aviso por mês.
- **Mês anterior não fechado:** teve movimento e não está fechado.
