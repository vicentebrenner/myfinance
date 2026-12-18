# Banco de dados

Postgres do Supabase. Cada pessoa só lê e muda os próprios dados (RLS em todas as tabelas) e as regras financeiras rodam em funções SQL. Dinheiro em centavos inteiros e meses como `date` no dia 1.

```mermaid
erDiagram
  auth_users ||--|| profiles : tem
  auth_users ||--o{ categories : tem
  auth_users ||--o{ transactions : tem
  auth_users ||--o{ recurring_items : tem
  auth_users ||--o{ budgets : tem
  auth_users ||--o{ savings_goals : tem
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
  transactions { uuid id PK text kind bigint amount_cents uuid category_id date occurred_on text description uuid import_id }
  recurring_items { uuid id PK text kind text schedule text name uuid category_id smallint due_day date start_month date end_month smallint installments_total }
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
