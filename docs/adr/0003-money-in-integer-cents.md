# 0003. Dinheiro em centavos inteiros

**Status:** aceito (16/12/2026)

## Contexto

`0,1 + 0,2` em ponto flutuante não dá `0,3`. Em finanças, centavo errado é bug visível.

## Decisão

Valores em centavos `bigint` no banco e `number` inteiro no front. `parseBRL` monta os centavos juntando dígitos como texto, sem `parseFloat`. Teto de R$ 10.000.000,00 por valor.

## Consequências

- Somas exatas em qualquer camada.
- Formatação só na borda (`formatBRL`, `Intl.NumberFormat('pt-BR')`).
