# Banco de dados

Postgres do Supabase. Toda tabela de usuário tem `user_id` e some junto com o usuário (`on delete cascade` direto para `auth.users`, ou via `recurring_items` nas três tabelas `recurring_*` de valores, ajustes e pagamentos), RLS `own_rows` (`user_id = (select auth.uid())`), `revoke all` de `anon` e grants por coluna para `authenticated`. Dinheiro em centavos (`bigint`), meses como `date` no dia 1, "hoje" em São Paulo (`today_sp()`).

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

  profiles { uuid user_id PK text display_name text theme text language bool onboarding_done }
  categories { uuid id PK text name int sort_order timestamptz archived_at }
  transactions { uuid id PK text kind bigint amount_cents uuid category_id date occurred_on text description }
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

Chaves estrangeiras compostas `(x_id, user_id)` garantem que um lançamento, fixo ou teto só aponte para categoria (ou item) do mesmo dono.

## Funções

| Função                                                                                | Modo     | Quem executa                     | Para quê                                                                      |
| ------------------------------------------------------------------------------------- | -------- | -------------------------------- | ----------------------------------------------------------------------------- |
| `list_transactions`                                                                   | invoker  | `authenticated`                  | Lista com pesquisa, filtros, ordenação e paginação                            |
| `reorder_categories`                                                                  | invoker  | `authenticated`                  | Ordem das categorias                                                          |
| `create_recurring_item`, `set_recurring_amount`, `end_recurring_item`                 | definer  | `authenticated`                  | Fixos e receitas; versões e ajustes só por aqui                               |
| `update_recurring_item`                                                               | invoker  | `authenticated`                  | Edita nome, categoria, dia e valor numa transação só                          |
| `mark_paid`                                                                           | definer  | `authenticated`                  | Marca pago (e o valor pago, se mudou)                                         |
| `recurring_month_amount`, `recurring_status`, `recurring_commitments`                 | invoker  | `authenticated`                  | Valor do mês, estado (pago, pendente, atrasado), comprometido                 |
| `set_budget`, `copy_budget`                                                           | definer  | `authenticated`                  | Teto por categoria e "copiar do mês anterior"                                 |
| `month_summary`, `budget_status`                                                      | invoker  | `authenticated`                  | Sobra do mês e estado do orçamento ([regras](financial-rules.md))             |
| `goal_deposit`, `goal_withdraw`, `delete_goal_movement`, `close_goal`                 | definer  | `authenticated`                  | Caixinhas: trava a caixinha, saldo nunca negativo                             |
| `month_spending`, `month_history`                                                     | invoker  | `authenticated`                  | Lançado, informado e considerado por categoria; histórico e acumulado         |
| `close_month`, `reopen_month`                                                         | definer  | `authenticated`                  | Fechamento: só mês que já acabou; ajuste é total fixo                         |
| `forecast`, `notifications`                                                           | invoker  | `authenticated`                  | Próximos meses (`month_summary` de cada um); alertas calculados, sem os lidos |
| `mark_notifications_read`                                                             | invoker  | `authenticated`                  | Marca como lido só alerta que existe agora                                    |
| `goal_balances` (view)                                                                | invoker  | `authenticated`                  | Saldo e quanto guardar por mês                                                |
| `delete_my_account`                                                                   | definer  | `authenticated`                  | Apaga só `auth.uid()`                                                         |
| `seed_demo_data`                                                                      | invoker  | `authenticated` (só JWT anônimo) | Dados fictícios da demonstração                                               |
| `cleanup_anonymous_users`                                                             | definer  | ninguém (só o `pg_cron`)         | Apaga anônimos com mais de 24 h, de hora em hora                              |
| `keepalive`                                                                           | definer  | `anon`                           | Escrita diária do Cron do Cloudflare                                          |
| `handle_new_user`, `seed_default_categories`, `enforce_demo_limits`, `set_updated_at` | triggers | —                                | Perfil e categorias no cadastro, limites da demonstração, `updated_at`        |

Toda função `security definer` usa `set search_path = ''`. As que o usuário chama conferem `auth.uid()`; `keepalive`, `cleanup_anonymous_users` e os triggers não agem em nome de um usuário. O trigger `keep_demo_anonymous` em `auth.users` impede a conta anônima de ganhar e-mail, telefone ou senha.
