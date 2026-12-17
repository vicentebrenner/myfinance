# 0002. Regras financeiras no Postgres

**Status:** aceito (16/12/2026)

## Contexto

Web e Flutter precisam mostrar exatamente os mesmos números (sobra, orçamento, fechamento, caixinhas). Calcular em dois lugares gera divergência.

## Decisão

O banco é a fonte oficial de todo cálculo: views (`security_invoker = true`) e funções SQL chamadas via RPC. Operações de vários passos são uma função só (tudo ou nada). `SECURITY DEFINER` só onde não tem jeito, com `set search_path = ''`.

## Consequências

- Um teste pgTAP por regra, com valores esperados.
- O front só exibe; mudar uma regra é uma migration nova.
