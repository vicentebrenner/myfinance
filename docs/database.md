# Banco de dados

Postgres do Neon. Cada pessoa só lê e muda os próprios dados (RLS em todas as tabelas) e as regras financeiras rodam em funções SQL. Dinheiro em centavos inteiros e meses como `date` no dia 1.

```mermaid
erDiagram
  users ||--|| profiles : tem
  users ||--o{ categories : tem
  users ||--o{ transactions : tem
  users ||--o{ recurring_items : tem
  users ||--o{ budgets : tem
  users ||--o{ savings_goals : tem
  users ||--o{ month_closings : fecha
  users ||--o{ cards : tem
  cards ||--o{ transactions : pagou
  cards ||--o{ card_payments : "fatura paga"
  users ||--o{ notification_reads : leu
  savings_goals ||--o{ savings_movements : "guardado e resgatado"
  month_closings ||--o{ closing_adjustments : "total informado"
  categories ||--o{ closing_adjustments : "categoria ajustada"
  categories ||--o{ transactions : classifica
  categories ||--o{ recurring_items : classifica
  categories ||--o{ budgets : limita
  recurring_items ||--o{ recurring_amounts : "versões de valor"
  recurring_items ||--o{ recurring_overrides : "só este mês"
  recurring_items ||--o{ recurring_payments : pago

  profiles { uuid user_id PK text display_name text theme text language text currency text news_seen bool onboarding_done }
  categories { uuid id PK text name text color text icon int sort_order timestamptz archived_at }
  transactions { uuid id PK text kind bigint amount_cents uuid category_id date occurred_on text description uuid import_id text external_id date warranty_until uuid card_id uuid purchase_id }
  cards { uuid id PK text name smallint closing_day smallint due_day }
  card_payments { uuid card_id PK date month PK date paid_on bigint amount_cents }
  recurring_items { uuid id PK text kind text schedule text name uuid category_id smallint due_day date start_month date end_month smallint installments_total smallint every_months smallint every_weeks date first_day smallint review_month }
  recurring_amounts { uuid id PK uuid item_id date effective_month bigint amount_cents }
  recurring_overrides { uuid item_id PK date month PK bigint amount_cents }
  recurring_payments { uuid item_id PK date month PK date paid_on }
  budgets { uuid user_id PK uuid category_id PK date month PK bigint amount_cents }
  savings_goals { uuid id PK text name bigint target_cents date deadline_month timestamptz archived_at }
  savings_movements { uuid id PK uuid goal_id text kind bigint amount_cents date occurred_on }
  month_closings { date month PK text status timestamptz closed_at }
  notification_reads { uuid user_id PK text key PK timestamptz read_at }
  closing_adjustments { date month PK uuid category_id PK bigint informed_total_cents bigint launched_at_closing_cents }
```

Chaves estrangeiras compostas `(x_id, user_id)` garantem que um lançamento, fixo ou limite só aponte para categoria (ou item) do mesmo dono.

## Principais funções

| Função                                       | O que faz                                                   |
| -------------------------------------------- | ----------------------------------------------------------- |
| `month_summary`, `month_history`             | sobra realizada e prevista de um mês, e o histórico         |
| `budget_status`, `set_budget`, `copy_budget` | situação do limite de cada categoria, definir e copiar      |
| `recurring_status`, `mark_paid`              | o que vence, está atrasado ou foi pago                      |
| `set_recurring_amount`                       | muda o valor de um fixo só neste mês ou daqui para a frente |
| `card_bills`                                 | faturas dos cartões, com total, vencimento e situação       |
| `goal_deposit`, `goal_withdraw`              | movimenta uma caixinha sem deixar o saldo negativo          |
| `close_month`, `reopen_month`                | fecha o mês, com ajuste por categoria, e reabre             |
| `forecast`, `notifications`                  | sobra dos próximos meses e avisos calculados na hora        |
| `restore_backup`                             | restaura um backup sem repetir o que já existe              |

As fórmulas estão em [Regras financeiras](financial-rules.md). As migrations ficam em `db/migrations` e rodam inteiras ou não rodam.
