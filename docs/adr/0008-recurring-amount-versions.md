# 0008. Versões de valor para gastos fixos

**Status:** aceito (17/12/2026)

## Contexto

Aluguel, internet e assinaturas mudam de valor com o tempo. Se o fixo guardasse um valor só, mudar hoje reescreveria os meses passados, e a sobra de meses antigos deixaria de bater com o que aconteceu.

## Decisão

O valor fica em `recurring_amounts`, uma linha por versão com o mês em que passa a valer. "Daqui pra frente" cria uma versão nova; "só este mês" grava um ajuste em `recurring_overrides`. O valor de um mês é o ajuste daquele mês ou, sem ele, a versão mais recente que já vale (`recurring_month_amount`). As duas tabelas só mudam pelas funções `create_recurring_item`, `set_recurring_amount` e `mark_paid`.

## Consequências

- Meses passados nunca mudam quando o valor muda.
- Ler o valor de um mês custa uma consulta a mais, resolvida no banco.
- A exportação traz versões e ajustes em arquivos separados.
