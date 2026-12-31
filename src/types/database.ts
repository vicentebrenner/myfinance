
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "public": {
          Tables: {
            "budgets": {
                  Row: {
                    "amount_cents": number,"category_id": string,"created_at": string,"month": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount_cents": number,"category_id": string,"created_at"?: string,"month": string,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "amount_cents"?: number,"category_id"?: string,"created_at"?: string,"month"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "budgets_category_id_user_id_fkey"
      columns: ["category_id","user_id"]
isOneToOne: false
      referencedRelation: "categories"
      referencedColumns: ["id","user_id"]
    }
                  ]
                },"card_payments": {
                  Row: {
                    "amount_cents": number | null,"card_id": string,"month": string,"paid_on": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount_cents"?: number | null,"card_id": string,"month": string,"paid_on": string,"user_id"?: string
                  }
                  Update: {
                    "amount_cents"?: number | null,"card_id"?: string,"month"?: string,"paid_on"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "card_payments_card_id_user_id_fkey"
      columns: ["card_id","user_id"]
isOneToOne: false
      referencedRelation: "cards"
      referencedColumns: ["id","user_id"]
    }
                  ]
                },"cards": {
                  Row: {
                    "closing_day": number,"created_at": string,"due_day": number,"id": string,"name": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "closing_day": number,"created_at"?: string,"due_day": number,"id": string,"name": string,"user_id"?: string
                  }
                  Update: {
                    "closing_day"?: number,"created_at"?: string,"due_day"?: number,"id"?: string,"name"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"categories": {
                  Row: {
                    "archived_at": string | null,"color": string,"created_at": string,"icon": string,"id": string,"name": string,"sort_order": number,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"color": string,"created_at"?: string,"icon": string,"id"?: string,"name": string,"sort_order": number,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "archived_at"?: string | null,"color"?: string,"created_at"?: string,"icon"?: string,"id"?: string,"name"?: string,"sort_order"?: number,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"closing_adjustments": {
                  Row: {
                    "category_id": string,"informed_total_cents": number,"launched_at_closing_cents": number,"month": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "category_id": string,"informed_total_cents": number,"launched_at_closing_cents": number,"month": string,"user_id"?: string
                  }
                  Update: {
                    "category_id"?: string,"informed_total_cents"?: number,"launched_at_closing_cents"?: number,"month"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "closing_adjustments_category_id_user_id_fkey"
      columns: ["category_id","user_id"]
isOneToOne: false
      referencedRelation: "categories"
      referencedColumns: ["id","user_id"]
    },{
      foreignKeyName: "closing_adjustments_user_id_month_fkey"
      columns: ["user_id","month"]
isOneToOne: false
      referencedRelation: "month_closings"
      referencedColumns: ["user_id","month"]
    }
                  ]
                },"dismissed_charges": {
                  Row: {
                    "created_at": string,"key": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"key": string,"user_id"?: string
                  }
                  Update: {
                    "created_at"?: string,"key"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"month_closings": {
                  Row: {
                    "closed_at": string,"month": string,"status": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "closed_at"?: string,"month": string,"status": string,"user_id"?: string
                  }
                  Update: {
                    "closed_at"?: string,"month"?: string,"status"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"notification_reads": {
                  Row: {
                    "key": string,"read_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "key": string,"read_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "key"?: string,"read_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"profiles": {
                  Row: {
                    "created_at": string,"currency": string,"display_name": string | null,"language": string | null,"news_seen": string | null,"onboarding_done": boolean,"theme": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"currency"?: string,"display_name"?: string | null,"language"?: string | null,"news_seen"?: string | null,"onboarding_done"?: boolean,"theme"?: string,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"currency"?: string,"display_name"?: string | null,"language"?: string | null,"news_seen"?: string | null,"onboarding_done"?: boolean,"theme"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"recurring_amounts": {
                  Row: {
                    "amount_cents": number,"created_at": string,"effective_month": string,"id": string,"installments": number | null,"item_id": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount_cents": number,"created_at"?: string,"effective_month": string,"id"?: string,"installments"?: number | null,"item_id": string,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "amount_cents"?: number,"created_at"?: string,"effective_month"?: string,"id"?: string,"installments"?: number | null,"item_id"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "recurring_amounts_item_id_user_id_fkey"
      columns: ["item_id","user_id"]
isOneToOne: false
      referencedRelation: "recurring_items"
      referencedColumns: ["id","user_id"]
    }
                  ]
                },"recurring_items": {
                  Row: {
                    "category_id": string | null,"created_at": string,"due_day": number | null,"end_month": string | null,"every_months": number | null,"every_weeks": number | null,"first_day": string | null,"id": string,"installments_total": number | null,"kind": string,"name": string,"review_month": number | null,"schedule": string,"start_month": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "category_id"?: string | null,"created_at"?: string,"due_day"?: number | null,"end_month"?: string | null,"every_months"?: number | null,"every_weeks"?: number | null,"first_day"?: string | null,"id": string,"installments_total"?: number | null,"kind": string,"name": string,"review_month"?: number | null,"schedule": string,"start_month": string,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "category_id"?: string | null,"created_at"?: string,"due_day"?: number | null,"end_month"?: string | null,"every_months"?: number | null,"every_weeks"?: number | null,"first_day"?: string | null,"id"?: string,"installments_total"?: number | null,"kind"?: string,"name"?: string,"review_month"?: number | null,"schedule"?: string,"start_month"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "recurring_items_category_id_user_id_fkey"
      columns: ["category_id","user_id"]
isOneToOne: false
      referencedRelation: "categories"
      referencedColumns: ["id","user_id"]
    }
                  ]
                },"recurring_overrides": {
                  Row: {
                    "amount_cents": number,"created_at": string,"item_id": string,"month": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount_cents": number,"created_at"?: string,"item_id": string,"month": string,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "amount_cents"?: number,"created_at"?: string,"item_id"?: string,"month"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "recurring_overrides_item_id_user_id_fkey"
      columns: ["item_id","user_id"]
isOneToOne: false
      referencedRelation: "recurring_items"
      referencedColumns: ["id","user_id"]
    }
                  ]
                },"recurring_payments": {
                  Row: {
                    "created_at": string,"item_id": string,"month": string,"paid_on": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"item_id": string,"month": string,"paid_on": string,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "created_at"?: string,"item_id"?: string,"month"?: string,"paid_on"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "recurring_payments_item_id_user_id_fkey"
      columns: ["item_id","user_id"]
isOneToOne: false
      referencedRelation: "recurring_items"
      referencedColumns: ["id","user_id"]
    }
                  ]
                },"savings_goals": {
                  Row: {
                    "archived_at": string | null,"created_at": string,"deadline_month": string | null,"id": string,"name": string,"target_cents": number,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"created_at"?: string,"deadline_month"?: string | null,"id": string,"name": string,"target_cents": number,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "archived_at"?: string | null,"created_at"?: string,"deadline_month"?: string | null,"id"?: string,"name"?: string,"target_cents"?: number,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"savings_movements": {
                  Row: {
                    "amount_cents": number,"created_at": string,"goal_id": string,"id": string,"kind": string,"occurred_on": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount_cents": number,"created_at"?: string,"goal_id": string,"id": string,"kind": string,"occurred_on": string,"user_id"?: string
                  }
                  Update: {
                    "amount_cents"?: number,"created_at"?: string,"goal_id"?: string,"id"?: string,"kind"?: string,"occurred_on"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "savings_movements_goal_id_user_id_fkey"
      columns: ["goal_id","user_id"]
isOneToOne: false
      referencedRelation: "savings_goals"
      referencedColumns: ["id","user_id"]
    }
                  ]
                },"transactions": {
                  Row: {
                    "amount_cents": number,"card_id": string | null,"category_id": string | null,"created_at": string,"description": string | null,"external_id": string | null,"id": string,"import_id": string | null,"kind": string,"occurred_on": string,"purchase_id": string | null,"updated_at": string,"user_id": string,"warranty_until": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "amount_cents": number,"card_id"?: string | null,"category_id"?: string | null,"created_at"?: string,"description"?: string | null,"external_id"?: string | null,"id": string,"import_id"?: string | null,"kind": string,"occurred_on": string,"purchase_id"?: string | null,"updated_at"?: string,"user_id"?: string,"warranty_until"?: string | null
                  }
                  Update: {
                    "amount_cents"?: number,"card_id"?: string | null,"category_id"?: string | null,"created_at"?: string,"description"?: string | null,"external_id"?: string | null,"id"?: string,"import_id"?: string | null,"kind"?: string,"occurred_on"?: string,"purchase_id"?: string | null,"updated_at"?: string,"user_id"?: string,"warranty_until"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "transactions_card_id_user_id_fkey"
      columns: ["card_id","user_id"]
isOneToOne: false
      referencedRelation: "cards"
      referencedColumns: ["id","user_id"]
    },{
      foreignKeyName: "transactions_category_id_user_id_fkey"
      columns: ["category_id","user_id"]
isOneToOne: false
      referencedRelation: "categories"
      referencedColumns: ["id","user_id"]
    }
                  ]
                }
          }
          Views: {
            "goal_balances": {
                  Row: {
                    "archived_at": string | null,"balance_cents": number,"created_at": string,"deadline_month": string | null,"id": string,"monthly_cents": number | null,"movement_count": number,"name": string,"saved_this_month": boolean | null,"target_cents": number
                  }
                  ComputedFields: never
                  Relationships: [
                    
                  ]
                }
          }
          Functions: {
            "budget_status":
{ Args: { "p_month": string }; Returns: {
              "budget_cents": number,"category_id": string,"name": string,"sort_order": number,"spent_cents": number,"status": string
            }[]
                           },
"card_bills":
{ Args: { "p_today"?: string }; Returns: {
              "card_id": string,"closes_on": string,"due_on": string,"month": string,"paid_cents": number,"paid_on": string,"purchases": number,"starts_on": string,"status": string,"total_cents": number
            }[]
                           },
"cleanup_demo_users":
{ Args: { "p_secret": string }; Returns: number
                           },
"close_goal":
{ Args: { "p_goal": string }; Returns: undefined
                           },
"close_month":
{ Args: { "p_adjustments"?: Json,"p_month": string }; Returns: undefined
                           },
"copy_budget":
{ Args: { "p_from": string,"p_to": string }; Returns: number
                           },
"create_demo_user":
{ Args: { "p_language"?: string,"p_secret": string }; Returns: {
              "email": string,"password": string
            }[]
                           },
"create_recurring_item":
{ Args: { "p_amount_cents": number,"p_category_id"?: string,"p_due_day"?: number,"p_end_month"?: string,"p_every_months"?: number,"p_every_weeks"?: number,"p_first_day"?: string,"p_id": string,"p_installments_total"?: number,"p_kind": string,"p_name": string,"p_review_month"?: number,"p_schedule": string,"p_start_month": string }; Returns: undefined
                           },
"delete_closed_goal":
{ Args: { "p_goal": string }; Returns: undefined
                           },
"delete_goal_movement":
{ Args: { "p_id": string }; Returns: undefined
                           },
"delete_my_account":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"drop_pushes":
{ Args: { "p_endpoints": (string)[],"p_secret": string }; Returns: undefined
                           },
"end_recurring_item":
{ Args: { "p_item": string,"p_last_month": string }; Returns: undefined
                           },
"ensure_profile":
{ Args: { "p_language"?: string }; Returns: undefined
                           },
"forecast":
{ Args: { "p_months"?: number,"p_today"?: string }; Returns: {
              "budget_cents": number,"budget_estimated": boolean,"fixed_cents": number,"forecast_cents": number,"income_cents": number,"month": string,"saved_cents": number,"variable_cents": number,"withdrawn_cents": number
            }[]
                           },
"goal_deposit":
{ Args: { "p_amount_cents": number,"p_goal": string,"p_id": string,"p_on": string }; Returns: undefined
                           },
"goal_withdraw":
{ Args: { "p_amount_cents": number,"p_goal": string,"p_id": string,"p_on": string }; Returns: undefined
                           },
"has_password":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"list_transactions":
{ Args: { "p_after_amount"?: number,"p_after_date"?: string,"p_after_id"?: string,"p_category_id"?: string,"p_from": string,"p_kind"?: string,"p_limit"?: number,"p_search"?: string,"p_sort"?: string,"p_to": string }; Returns: {
              "amount_cents": number,
"card_id": string | null,
"category_id": string | null,
"created_at": string,
"description": string | null,
"external_id": string | null,
"id": string,
"import_id": string | null,
"kind": string,
"occurred_on": string,
"purchase_id": string | null,
"updated_at": string,
"user_id": string,
"warranty_until": string | null
            }[]
                          SetofOptions: {
        from: "*"
        to: "transactions"
        isOneToOne: false
        isSetofReturn: true
      } },
"mail_failed":
{ Args: { "p_secret": string }; Returns: undefined
                           },
"mark_notifications_read":
{ Args: { "p_keys": (string)[] }; Returns: undefined
                           },
"mark_paid":
{ Args: { "p_amount_cents"?: number,"p_item": string,"p_month": string,"p_paid_on": string }; Returns: undefined
                           },
"month_history":
{ Args: { "p_to": string }; Returns: {
              "accumulated_cents": number,"budget_count": number,"closing_status": string,"fixed_cents": number,"income_cents": number,"month": string,"over_count": number,"realized_cents": number,"saved_cents": number,"variable_cents": number,"withdrawn_cents": number
            }[]
                           },
"month_spending":
{ Args: { "p_month": string }; Returns: {
              "adjusted": boolean,"category_id": string,"considered_cents": number,"informed_cents": number,"launched_cents": number
            }[]
                           },
"month_summary":
{ Args: { "p_month": string }; Returns: {
              "fixed_cents": number,"forecast_cents": number,"income_cents": number,"realized_cents": number,"saved_cents": number,"variable_cents": number,"withdrawn_cents": number
            }[]
                           },
"notifications":
{ Args: { "p_today"?: string }; Returns: {
              "amount_cents": number,"due_on": string,"key": string,"kind": string,"month": string,"name": string,"ref_id": string
            }[]
                           },
"queue_pushes":
{ Args: { "p_secret": string,"p_today"?: string }; Returns: undefined
                           },
"recurring_commitments":
{ Args: { "p_month": string,"p_to"?: string }; Returns: {
              "end_month": string,"id": string,"name": string,"total_cents": number
            }[]
                           },
"recurring_month_amount":
{ Args: { "p_item": string,"p_month": string }; Returns: number
                           },
"recurring_status":
{ Args: { "p_month": string,"p_today"?: string }; Returns: {
              "amount_cents": number,"category_id": string,"cycle_start": string,"due_day": number,"due_on": string,"each_cents": number,"end_month": string,"estimated": boolean,"every_months": number,"every_weeks": number,"first_day": string,"id": string,"installment_number": number,"installments_total": number,"kind": string,"name": string,"paid_on": string,"review_month": number,"schedule": string,"start_month": string,"status": string,"times": number
            }[]
                           },
"remove_push_subscription":
{ Args: { "p_endpoint"?: string }; Returns: undefined
                           },
"reopen_month":
{ Args: { "p_month": string }; Returns: undefined
                           },
"reorder_categories":
{ Args: { "p_ids": (string)[] }; Returns: undefined
                           },
"restore_backup":
{ Args: { "p_data": Json }; Returns: Json
                           },
"save_push_subscription":
{ Args: { "p_auth": string,"p_endpoint": string,"p_p256dh": string }; Returns: undefined
                           },
"seed_default_categories":
{ Args: { "p_language"?: string,"p_user": string }; Returns: undefined
                           },
"seed_demo_data":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"set_budget":
{ Args: { "p_amount_cents": number,"p_category_id": string,"p_month": string }; Returns: undefined
                           },
"set_language":
{ Args: { "p_language": string }; Returns: undefined
                           },
"set_recurring_amount":
{ Args: { "p_amount_cents": number,"p_item": string,"p_month": string,"p_scope": string }; Returns: undefined
                           },
"set_recurring_installments":
{ Args: { "p_installments": number,"p_item": string,"p_month": string }; Returns: undefined
                           },
"take_pushes":
{ Args: { "p_secret": string }; Returns: {
              "alerts": Json,"auth": string,"endpoint": string,"language": string,"p256dh": string
            }[]
                           },
"today_sp":
{ Args: { "p_now"?: string }; Returns: string
                           },
"update_goal_movement":
{ Args: { "p_amount_cents": number,"p_id": string }; Returns: undefined
                           },
"update_recurring_item":
{ Args: { "p_amount_cents"?: number,"p_category_id": string,"p_due_day": number,"p_installments"?: number,"p_item": string,"p_month"?: string,"p_name": string,"p_review_month"?: number,"p_scope"?: string }; Returns: undefined
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Insert: infer I
    }
    ? I
    : never
  : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Update: infer U
    }
    ? U
    : never
  : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "public": {
          Enums: {
            
          }
        }
} as const
