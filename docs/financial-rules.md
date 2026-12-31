# Regras financeiras

Quem calcula é o banco; o site só mostra o resultado. Cada regra tem teste em `db/tests`.

## Fórmulas do mês M

| Sigla | O que é                | De onde vem                                                                                                       |
| ----- | ---------------------- | ----------------------------------------------------------------------------------------------------------------- |
| R     | Entradas               | rendas recorrentes que valem em M + entradas lançadas em M                                                        |
| F     | Fixos                  | gastos fixos que valem em M, pelo valor planejado do mês (pago ou não)                                            |
| V     | Variável               | soma do considerado de cada categoria em M (Vc): o lançado, ou o total informado se o mês está fechado com ajuste |
| G, S  | Guardado e resgatado   | depósitos e resgates das caixinhas com data em M                                                                  |
| Oc    | Orçamento da categoria | limite de M (0 se não tem)                                                                                        |

- **Sobra realizada** = R − F − V − G + S
- **Sobra prevista** = R − F − Σc max(Oc, Vc) − G + S
- **Valor planejado de um fixo em M** = ajuste "só este mês" de M, senão a versão mais recente com início até M (`recurring_month_amount`).
- **Conta que volta** (IPVA, IPTU, água bimestral): vale nos primeiros meses de cada volta, um por parcela. A volta conta do mês de início; o número de vezes fica na versão do valor, então mudar em um ano não mexe nos anteriores. O ano novo usa o valor do ano passado até a pessoa confirmar.
- **Conta por semana** (diarista, terapia): valor de cada vez × quantas vezes o dia cai no mês, de 1 em 1 ou de 2 em 2 semanas a partir do primeiro dia. O pagamento é do mês inteiro e vence na última vez.
- **Comprometido até dezembro** = soma, de M até dezembro do mesmo ano e só até o fim de cada item, do valor planejado de cada gasto fixo naquele mês. Versões futuras ("daqui pra frente") e ajustes "só este mês" já gravados entram no mês em que valem: é o que a pessoa vai pagar de fato.
- **Vence em 7 dias (Início)** = gastos fixos não pagos do mês atual (e do seguinte, quando os 7 dias viram o mês) com vencimento até hoje + 7 ou atrasados. O estado é por mês: um mês passado sem pagamento continua atrasado na tela Fixos daquele mês, e não aparece no Início.
- **Renda recebida** = marcar como recebida guarda a data e, se mudou, o valor do mês. A sobra conta a renda do mês recebida ou não.

Funções: `month_summary(mês)`, `budget_status(mês)`, `recurring_status(mês)`, `recurring_commitments(mês, até)`.

## Estado do orçamento

| Estado    | Regra                                        | Texto               |
| --------- | -------------------------------------------- | ------------------- |
| `none`    | sem limite no mês                            | Sem limite definido |
| `ok`      | gasto abaixo de 80% do limite (ou sem gasto) | Restam R$ x         |
| `warning` | gasto de 80% a 100% do limite                | Restam R$ x         |
| `over`    | gasto acima do limite                        | Passou R$ x         |

## Próximos meses

Sobra prevista dos 6 meses depois do atual, com a mesma `month_summary`: rendas, fixos, parcelas e orçamentos. Mês sem nenhum orçamento usa, como estimativa, o do último mês que tem um (sem as categorias arquivadas).

## Cartão de crédito

- **A compra conta no mês em que foi feita**, como qualquer gasto. A fatura só agrupa as compras: pagar não vira outro gasto.
- **Fatura da compra:** a do primeiro fechamento depois do dia dela. Compra no dia do fechamento já é da próxima.
- **Vencimento:** no mês do fechamento, se o dia de vencer vem depois do dia de fechar; senão, no mês seguinte. Mês mais curto usa o último dia.
- **Total da fatura** = gastos − estornos.
- **Parcelas:** um lançamento por mês, com os centavos que sobram na primeira.
- Fatura que venceu antes de o cartão ser cadastrado não aparece como atrasada.
- **Fatura paga:** o pagamento fica no mês em que ela fecha, então mudar o vencimento do cartão não troca as pagas. Compra que entra depois não reabre a fatura: a tela mostra quanto entrou.

Função: `card_bills()`.

## Notificações

Calculadas na hora; só a chave das lidas fica gravada, e alerta lido não volta.

- **Fixo vence em breve:** pendente e vence de hoje até daqui a 3 dias (vale na virada do mês).
- **Fixo atrasado:** não pago, deste mês ou do anterior.
- **Conta anual vai voltar:** no mês anterior ao da primeira parcela, enquanto o valor do ano novo não foi confirmado.
- **Reajuste:** no mês escolhido de cada ano, menos no que a conta começou, até o valor mudar "daqui pra frente" naquele mês.
- **Fatura do cartão:** fechada e vence em até 3 dias, ou atrasada.
- **Orçamento:** de 80% a 100% do limite, ou acima do limite, no mês atual.
- **Caixinha completa:** saldo ≥ meta.
- **Caixinha, quanto guardar por mês:** (meta − saldo) ÷ meses até o prazo, para cima no centavo. O mês atual conta até ter um depósito; depois, o que falta se divide só pelos próximos meses.
- **Caixinha atrás do ritmo:** com prazo e saldo menor que meta × (meses completos desde a criação ÷ meses da criação ao prazo). Um aviso por mês.
- **Mês anterior não fechado:** teve movimento e não está fechado.
