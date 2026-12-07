export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      cart_items: {
        Row: {
          id: string
          product_id: string
          quantity: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          product_id: string
          quantity?: number
          user_id: string
        }
        Update: {
          id?: string
          product_id?: string
          quantity?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "cart_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cart_items_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      categories: {
        Row: {
          active: boolean
          id: string
          name: string
          slug: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          id?: string
          name: string
          slug: string
          sort_order?: number
        }
        Update: {
          active?: boolean
          id?: string
          name?: string
          slug?: string
          sort_order?: number
        }
        Relationships: []
      }
      commerce_checkout_keys: {
        Row: {
          checkout_key: string
          created_at: string
          identity_hash: string
          order_id: string
          request_hash: string
          request_snapshot: NonNullable<Json>
          request_version: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          checkout_key: string
          created_at?: string
          identity_hash: string
          order_id: string
          request_hash: string
          request_snapshot: NonNullable<Json>
          request_version?: number
          user_id: string
        }
        Update: {
          checkout_key?: string
          created_at?: string
          identity_hash?: string
          order_id?: string
          request_hash?: string
          request_snapshot?: NonNullable<Json>
          request_version?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "commerce_checkout_keys_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: true
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "commerce_checkout_keys_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      finance_audit_log: {
        Row: {
          action: string
          actor_id: string | null
          amount: number | null
          created_at: string
          customer_id: string | null
          database_role: string
          id: string
          kind: string
          new_data: Json | null
          note: string
          old_data: Json | null
          record_id: string
          status: string
          table_name: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          amount?: number | null
          created_at?: string
          customer_id?: string | null
          database_role?: string
          id?: string
          kind?: string
          new_data?: Json | null
          note?: string
          old_data?: Json | null
          record_id: string
          status?: string
          table_name: string
        }
        Update: {
          action?: string
          actor_id?: string | null
          amount?: number | null
          created_at?: string
          customer_id?: string | null
          database_role?: string
          id?: string
          kind?: string
          new_data?: Json | null
          note?: string
          old_data?: Json | null
          record_id?: string
          status?: string
          table_name?: string
        }
        Relationships: [
          {
            foreignKeyName: "finance_audit_log_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "finance_customers"
            referencedColumns: ["id"]
          },
        ]
      }
      finance_customers: {
        Row: {
          created_at: string
          customer_code: string | null
          id: string
          profile_id: string
          referral_code: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          customer_code?: string | null
          id?: string
          profile_id: string
          referral_code?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          customer_code?: string | null
          id?: string
          profile_id?: string
          referral_code?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "finance_customers_profile_id_profiles_fkey"
            columns: ["profile_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      finance_modules: {
        Row: {
          code: string
          config: NonNullable<Json>
          created_at: string
          enabled: boolean
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          code: string
          config?: NonNullable<Json>
          created_at?: string
          enabled?: boolean
          updated_at?: string
        }
        Update: {
          code?: string
          config?: NonNullable<Json>
          created_at?: string
          enabled?: boolean
          updated_at?: string
        }
        Relationships: []
      }
      finance_operations: {
        Row: {
          actor_id: string | null
          completed_at: string | null
          created_at: string
          customer_id: string
          id: string
          idempotency_key: string
          metadata: NonNullable<Json>
          module: string
          operation_type: string
          order_id: string | null
          reason: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          completed_at?: string | null
          created_at?: string
          customer_id: string
          id?: string
          idempotency_key: string
          metadata?: NonNullable<Json>
          module: string
          operation_type: string
          order_id?: string | null
          reason?: string
          status?: string
          updated_at?: string
        }
        Update: {
          actor_id?: string | null
          completed_at?: string | null
          created_at?: string
          customer_id?: string
          id?: string
          idempotency_key?: string
          metadata?: NonNullable<Json>
          module?: string
          operation_type?: string
          order_id?: string | null
          reason?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "finance_operations_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "finance_customers"
            referencedColumns: ["id"]
          },
        ]
      }
      finance_pay_accounts: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          created_at: string
          credit_limit: number
          credit_used: number
          currency: string
          customer_id: string
          id: string
          status: string
          suspended_until: string | null
          tier: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string
          credit_limit?: number
          credit_used?: number
          currency?: string
          customer_id: string
          id?: string
          status?: string
          suspended_until?: string | null
          tier?: string
          updated_at?: string
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string
          credit_limit?: number
          credit_used?: number
          currency?: string
          customer_id?: string
          id?: string
          status?: string
          suspended_until?: string | null
          tier?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "finance_pay_accounts_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "finance_customers"
            referencedColumns: ["id"]
          },
        ]
      }
      finance_pay_installments: {
        Row: {
          account_id: string
          amount: number
          created_at: string
          customer_id: string | null
          due_at: string | null
          id: string
          installment_number: number
          paid_at: string | null
          payment_operation_id: string | null
          plan_id: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          account_id: string
          amount: number
          created_at?: string
          customer_id?: string | null
          due_at?: string | null
          id?: string
          installment_number?: number
          paid_at?: string | null
          payment_operation_id?: string | null
          plan_id?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          account_id?: string
          amount?: number
          created_at?: string
          customer_id?: string | null
          due_at?: string | null
          id?: string
          installment_number?: number
          paid_at?: string | null
          payment_operation_id?: string | null
          plan_id?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "finance_pay_installments_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "finance_pay_accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "finance_pay_installments_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "finance_pay_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      finance_pay_plans: {
        Row: {
          account_id: string | null
          code: string
          config: NonNullable<Json>
          created_at: string
          currency: string
          customer_id: string | null
          enabled: boolean
          id: string
          name: string
          operation_id: string | null
          principal: number | null
          request_id: string | null
          status: string
          terms_version: string
        }
        ComputedFields: never
        Insert: {
          account_id?: string | null
          code: string
          config?: NonNullable<Json>
          created_at?: string
          currency?: string
          customer_id?: string | null
          enabled?: boolean
          id?: string
          name: string
          operation_id?: string | null
          principal?: number | null
          request_id?: string | null
          status?: string
          terms_version?: string
        }
        Update: {
          account_id?: string | null
          code?: string
          config?: NonNullable<Json>
          created_at?: string
          currency?: string
          customer_id?: string | null
          enabled?: boolean
          id?: string
          name?: string
          operation_id?: string | null
          principal?: number | null
          request_id?: string | null
          status?: string
          terms_version?: string
        }
        Relationships: []
      }
      finance_pay_tiers: {
        Row: {
          code: string
          created_at: string
          enabled: boolean
          max_credit_mxn: number
          min_account_days: number
          min_completed_orders: number
          min_purchase_mxn: number
          name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          enabled?: boolean
          max_credit_mxn?: number
          min_account_days?: number
          min_completed_orders?: number
          min_purchase_mxn?: number
          name: string
          updated_at?: string
        }
        Update: {
          code?: string
          created_at?: string
          enabled?: boolean
          max_credit_mxn?: number
          min_account_days?: number
          min_completed_orders?: number
          min_purchase_mxn?: number
          name?: string
          updated_at?: string
        }
        Relationships: []
      }
      finance_pay_tier_rules: {
        Row: {
          code: string
          name: string
          criteria: Json
          max_credit_mxn: number | null
          enabled: boolean
          approval_status: string
          version: number
          created_at: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          code?: string
          name?: string
          criteria?: Json
          max_credit_mxn?: number | null
          enabled?: boolean
          approval_status?: string
          version?: number
          created_at?: string
          updated_at?: string
        }
        Update: {
          code?: string
          name?: string
          criteria?: Json
          max_credit_mxn?: number | null
          enabled?: boolean
          approval_status?: string
          version?: number
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      finance_pay_evaluations: {
        Row: {
          id: string
          customer_id: string
          tier_code: string | null
          eligible: boolean
          initial_limit_mxn: number
          credit_available_mxn: number
          metrics: Json
          rules_version: number
          evaluated_at: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          customer_id?: string
          tier_code?: string | null
          eligible?: boolean
          initial_limit_mxn?: number
          credit_available_mxn?: number
          metrics?: Json
          rules_version?: number
          evaluated_at?: string
        }
        Update: {
          id?: string
          customer_id?: string
          tier_code?: string | null
          eligible?: boolean
          initial_limit_mxn?: number
          credit_available_mxn?: number
          metrics?: Json
          rules_version?: number
          evaluated_at?: string
        }
        Relationships: []
      }
      finance_pay_delinquencies: {
        Row: {
          id: string
          customer_id: string
          account_id: string
          installment_id: string | null
          status: string
          overdue_days: number
          pending_balance_mxn: number
          proposed_restructure_id: string | null
          created_at: string
          resolved_at: string | null
        }
        ComputedFields: never
        Insert: {
          id?: string
          customer_id?: string
          account_id?: string
          installment_id?: string | null
          status?: string
          overdue_days?: number
          pending_balance_mxn?: number
          proposed_restructure_id?: string | null
          created_at?: string
          resolved_at?: string | null
        }
        Update: {
          id?: string
          customer_id?: string
          account_id?: string
          installment_id?: string | null
          status?: string
          overdue_days?: number
          pending_balance_mxn?: number
          proposed_restructure_id?: string | null
          created_at?: string
          resolved_at?: string | null
        }
        Relationships: []
      }
      finance_pay_statements: {
        Row: {
          id: string
          customer_id: string
          account_id: string
          period_start: string
          period_end: string
          cut_off_at: string
          due_at: string | null
          purchases_total_mxn: number
          principal_pending_mxn: number
          interest_total_mxn: number
          payments_total_mxn: number
          total_due_mxn: number
          status: string
          created_at: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          customer_id?: string
          account_id?: string
          period_start?: string
          period_end?: string
          cut_off_at?: string
          due_at?: string | null
          purchases_total_mxn?: number
          principal_pending_mxn?: number
          interest_total_mxn?: number
          payments_total_mxn?: number
          total_due_mxn?: number
          status?: string
          created_at?: string
        }
        Update: {
          id?: string
          customer_id?: string
          account_id?: string
          period_start?: string
          period_end?: string
          cut_off_at?: string
          due_at?: string | null
          purchases_total_mxn?: number
          principal_pending_mxn?: number
          interest_total_mxn?: number
          payments_total_mxn?: number
          total_due_mxn?: number
          status?: string
          created_at?: string
        }
        Relationships: []
      }
      finance_pay_restructures: {
        Row: {
          id: string
          customer_id: string
          account_id: string
          plan_id: string | null
          status: string
          principal_pending_mxn: number
          additional_interest_mxn: number
          total_due_mxn: number
          terms: Json
          idempotency_key: string
          proposed_at: string
          accepted_at: string | null
          accepted_by: string | null
        }
        ComputedFields: never
        Insert: {
          id?: string
          customer_id?: string
          account_id?: string
          plan_id?: string | null
          status?: string
          principal_pending_mxn?: number
          additional_interest_mxn?: number
          total_due_mxn?: number
          terms?: Json
          idempotency_key?: string
          proposed_at?: string
          accepted_at?: string | null
          accepted_by?: string | null
        }
        Update: {
          id?: string
          customer_id?: string
          account_id?: string
          plan_id?: string | null
          status?: string
          principal_pending_mxn?: number
          additional_interest_mxn?: number
          total_due_mxn?: number
          terms?: Json
          idempotency_key?: string
          proposed_at?: string
          accepted_at?: string | null
          accepted_by?: string | null
        }
        Relationships: []
      }
      finance_pay_payment_allocations: {
        Row: {
          id: string
          customer_id: string
          installment_id: string
          operation_id: string
          amount_mxn: number
          principal_amount_mxn: number
          interest_amount_mxn: number
          created_at: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          customer_id?: string
          installment_id?: string
          operation_id?: string
          amount_mxn?: number
          principal_amount_mxn?: number
          interest_amount_mxn?: number
          created_at?: string
        }
        Update: {
          id?: string
          customer_id?: string
          installment_id?: string
          operation_id?: string
          amount_mxn?: number
          principal_amount_mxn?: number
          interest_amount_mxn?: number
          created_at?: string
        }
        Relationships: []
      }
      finance_points_movements: {
        Row: {
          created_at: string
          customer_id: string
          expires_at: string | null
          id: string
          module: string
          operation_id: string
          operation_type: string
          order_id: string | null
          points_delta: number
          reason: string
          reverses_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          customer_id: string
          expires_at?: string | null
          id?: string
          module?: string
          operation_id: string
          operation_type: string
          order_id?: string | null
          points_delta: number
          reason?: string
          reverses_id?: string | null
        }
        Update: {
          created_at?: string
          customer_id?: string
          expires_at?: string | null
          id?: string
          module?: string
          operation_id?: string
          operation_type?: string
          order_id?: string | null
          points_delta?: number
          reason?: string
          reverses_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "finance_points_movements_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "finance_customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "finance_points_movements_operation_id_fkey"
            columns: ["operation_id"]
            isOneToOne: true
            referencedRelation: "finance_operations"
            referencedColumns: ["id"]
          },
        ]
      }
      finance_referrals: {
        Row: {
          completed_at: string | null
          created_at: string
          customer_id: string | null
          id: string
          invited_customer_id: string | null
          inviter_customer_id: string | null
          referral_code: string
          reward_snapshot: NonNullable<Json>
          status: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          created_at?: string
          customer_id?: string | null
          id?: string
          invited_customer_id?: string | null
          inviter_customer_id?: string | null
          referral_code: string
          reward_snapshot?: NonNullable<Json>
          status?: string
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          customer_id?: string | null
          id?: string
          invited_customer_id?: string | null
          inviter_customer_id?: string | null
          referral_code?: string
          reward_snapshot?: NonNullable<Json>
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "finance_referrals_invited_customer_id_fkey"
            columns: ["invited_customer_id"]
            isOneToOne: true
            referencedRelation: "finance_customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "finance_referrals_inviter_customer_id_fkey"
            columns: ["inviter_customer_id"]
            isOneToOne: false
            referencedRelation: "finance_customers"
            referencedColumns: ["id"]
          },
        ]
      }
      finance_requests: {
        Row: {
          created_at: string
          customer_id: string
          details: NonNullable<Json>
          id: string
          idempotency_key: string
          module: string
          operation_id: string | null
          request_type: string
          requested_by: string | null
          resolution: string
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          customer_id: string
          details?: NonNullable<Json>
          id?: string
          idempotency_key: string
          module: string
          operation_id?: string | null
          request_type: string
          requested_by?: string | null
          resolution?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          customer_id?: string
          details?: NonNullable<Json>
          id?: string
          idempotency_key?: string
          module?: string
          operation_id?: string | null
          request_type?: string
          requested_by?: string | null
          resolution?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "finance_requests_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "finance_customers"
            referencedColumns: ["id"]
          },
        ]
      }
      finance_trust_assessments: {
        Row: {
          created_at: string
          customer_id: string
          id: string
          module: string
          operation_id: string | null
          result: NonNullable<Json>
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          customer_id: string
          id?: string
          module?: string
          operation_id?: string | null
          result?: NonNullable<Json>
          status?: string
        }
        Update: {
          created_at?: string
          customer_id?: string
          id?: string
          module?: string
          operation_id?: string | null
          result?: NonNullable<Json>
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "finance_trust_assessments_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "finance_customers"
            referencedColumns: ["id"]
          },
        ]
      }
      finance_wallet_accounts: {
        Row: {
          bucket: string
          created_at: string
          currency: string
          customer_id: string
          id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          bucket: string
          created_at?: string
          currency?: string
          customer_id: string
          id?: string
          updated_at?: string
        }
        Update: {
          bucket?: string
          created_at?: string
          currency?: string
          customer_id?: string
          id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "finance_wallet_accounts_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "finance_customers"
            referencedColumns: ["id"]
          },
        ]
      }
      finance_wallet_movements: {
        Row: {
          account_id: string
          amount_delta: number
          created_at: string
          customer_id: string
          id: string
          module: string
          operation_id: string
          reverses_id: string | null
        }
        ComputedFields: never
        Insert: {
          account_id: string
          amount_delta: number
          created_at?: string
          customer_id: string
          id?: string
          module?: string
          operation_id: string
          reverses_id?: string | null
        }
        Update: {
          account_id?: string
          amount_delta?: number
          created_at?: string
          customer_id?: string
          id?: string
          module?: string
          operation_id?: string
          reverses_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "finance_wallet_movements_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "finance_wallet_accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "finance_wallet_movements_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "finance_customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "finance_wallet_movements_operation_id_fkey"
            columns: ["operation_id"]
            isOneToOne: true
            referencedRelation: "finance_operations"
            referencedColumns: ["id"]
          },
        ]
      }
      free_fire_verifications: {
        Row: {
          context: string
          created_at: string
          details: Json
          id: string
          nickname: string
          region: string
          uid: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          context?: string
          created_at?: string
          details?: Json
          id?: string
          nickname: string
          region: string
          uid: string
          user_id: string
        }
        Update: {
          context?: string
          created_at?: string
          details?: Json
          id?: string
          nickname?: string
          region?: string
          uid?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "free_fire_verifications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      order_events: {
        Row: {
          actor_id: string
          created_at: string
          id: string
          order_id: string
          previous_status: Database["public"]["Enums"]["order_status"] | null
          reason: string | null
          status: Database["public"]["Enums"]["order_status"]
        }
        ComputedFields: never
        Insert: {
          actor_id: string
          created_at?: string
          id?: string
          order_id: string
          previous_status?: Database["public"]["Enums"]["order_status"] | null
          reason?: string | null
          status: Database["public"]["Enums"]["order_status"]
        }
        Update: {
          actor_id?: string
          created_at?: string
          id?: string
          order_id?: string
          previous_status?: Database["public"]["Enums"]["order_status"] | null
          reason?: string | null
          status?: Database["public"]["Enums"]["order_status"]
        }
        Relationships: [
          {
            foreignKeyName: "order_events_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_events_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      order_external_refunds: {
        Row: {
          actor_id: string
          amount_currency: number
          amount_mxn: number
          created_at: string
          currency: string
          evidence_hash: string | null
          evidence_path: string | null
          exchange_rate: number
          id: string
          idempotency_key: string
          order_id: string
          previous_status: string | null
          reason: string
          reference: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          actor_id: string
          amount_currency: number
          amount_mxn: number
          created_at?: string
          currency: string
          evidence_hash?: string | null
          evidence_path?: string | null
          exchange_rate: number
          id?: string
          idempotency_key: string
          order_id: string
          previous_status?: string | null
          reason?: string
          reference?: string | null
          status: string
          updated_at?: string
        }
        Update: {
          actor_id?: string
          amount_currency?: number
          amount_mxn?: number
          created_at?: string
          currency?: string
          evidence_hash?: string | null
          evidence_path?: string | null
          exchange_rate?: number
          id?: string
          idempotency_key?: string
          order_id?: string
          previous_status?: string | null
          reason?: string
          reference?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "order_external_refunds_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_external_refunds_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      order_items: {
        Row: {
          id: string
          order_id: string
          product_id: string
          product_name: string
          quantity: number
          unit_price: number
          unit_price_mxn_snapshot: number | null
        }
        ComputedFields: never
        Insert: {
          id?: string
          order_id: string
          product_id: string
          product_name: string
          quantity: number
          unit_price: number
          unit_price_mxn_snapshot?: number | null
        }
        Update: {
          id?: string
          order_id?: string
          product_id?: string
          product_name?: string
          quantity?: number
          unit_price?: number
          unit_price_mxn_snapshot?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "order_items_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      order_payment_attempts: {
        Row: {
          actor_id: string
          attempt_kind: string
          created_at: string
          evidence_hash: string | null
          id: string
          order_id: string
          outcome: string
          receipt_storage_path: string | null
          reference: string | null
          rejection_reason: string | null
          related_attempt_id: string | null
        }
        ComputedFields: never
        Insert: {
          actor_id: string
          attempt_kind: string
          created_at?: string
          evidence_hash?: string | null
          id?: string
          order_id: string
          outcome: string
          receipt_storage_path?: string | null
          reference?: string | null
          rejection_reason?: string | null
          related_attempt_id?: string | null
        }
        Update: {
          actor_id?: string
          attempt_kind?: string
          created_at?: string
          evidence_hash?: string | null
          id?: string
          order_id?: string
          outcome?: string
          receipt_storage_path?: string | null
          reference?: string | null
          rejection_reason?: string | null
          related_attempt_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "order_payment_attempts_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_payment_attempts_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_payment_attempts_related_attempt_id_fkey"
            columns: ["related_attempt_id"]
            isOneToOne: false
            referencedRelation: "order_payment_attempts"
            referencedColumns: ["id"]
          },
        ]
      }
      orders: {
        Row: {
          created_at: string
          currency: string
          exchange_rate: number | null
          external_payment_status: string | null
          free_fire_id: string
          id: string
          order_number: number
          payment_instructions: string
          payment_method: string
          payment_method_id: string | null
          payment_method_snapshot: Json | null
          payment_reference: string
          payment_rejection: string
          pending_total: number | null
          pending_total_mxn: number | null
          points_discount_currency: number
          points_discount_mxn: number
          points_redeemed: number
          points_snapshot: NonNullable<Json>
          referral_applied: boolean
          referral_code: string | null
          referral_points: number
          receipt_path: string
          status: Database["public"]["Enums"]["order_status"]
          total: number
          total_mxn_snapshot: number | null
          user_id: string
          wallet_promotional: number
          wallet_recharged: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          currency: string
          exchange_rate?: number | null
          external_payment_status?: string | null
          free_fire_id: string
          id?: string
          order_number?: never
          payment_instructions?: string
          payment_method: string
          payment_method_id?: string | null
          payment_method_snapshot?: Json | null
          payment_reference?: string
          payment_rejection?: string
          pending_total?: number | null
          pending_total_mxn?: number | null
          points_discount_currency?: number
          points_discount_mxn?: number
          points_redeemed?: number
          points_snapshot?: NonNullable<Json>
          referral_applied?: boolean
          referral_code?: string | null
          referral_points?: number
          receipt_path?: string
          status?: Database["public"]["Enums"]["order_status"]
          total: number
          total_mxn_snapshot?: number | null
          user_id: string
          wallet_promotional?: number
          wallet_recharged?: number
        }
        Update: {
          created_at?: string
          currency?: string
          exchange_rate?: number | null
          external_payment_status?: string | null
          free_fire_id?: string
          id?: string
          order_number?: never
          payment_instructions?: string
          payment_method?: string
          payment_method_id?: string | null
          payment_method_snapshot?: Json | null
          payment_reference?: string
          payment_rejection?: string
          pending_total?: number | null
          pending_total_mxn?: number | null
          points_discount_currency?: number
          points_discount_mxn?: number
          points_redeemed?: number
          points_snapshot?: NonNullable<Json>
          referral_applied?: boolean
          referral_code?: string | null
          referral_points?: number
          receipt_path?: string
          status?: Database["public"]["Enums"]["order_status"]
          total?: number
          total_mxn_snapshot?: number | null
          user_id?: string
          wallet_promotional?: number
          wallet_recharged?: number
        }
        Relationships: [
          {
            foreignKeyName: "orders_payment_method_id_fkey"
            columns: ["payment_method_id"]
            isOneToOne: false
            referencedRelation: "payment_methods"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_methods: {
        Row: {
          active: boolean
          archived_at: string | null
          description: string
          id: string
          instructions: string
          message: string
          name: string
          receiving_details: string
          scope: string
          slug: string
          sort_order: number
          supported_currencies: string[]
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          archived_at?: string | null
          description?: string
          id?: string
          instructions?: string
          message?: string
          name: string
          receiving_details?: string
          scope?: string
          slug: string
          sort_order?: number
          supported_currencies?: string[]
        }
        Update: {
          active?: boolean
          archived_at?: string | null
          description?: string
          id?: string
          instructions?: string
          message?: string
          name?: string
          receiving_details?: string
          scope?: string
          slug?: string
          sort_order?: number
          supported_currencies?: string[]
        }
        Relationships: []
      }
      points_debts: {
        Row: {
          created_at: string
          created_by: string
          customer_id: string
          id: string
          order_id: string
          points_owed: number
          points_remaining: number
          settled_at: string | null
          source_reward_movement_id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by: string
          customer_id: string
          id?: string
          order_id: string
          points_owed: number
          points_remaining: number
          settled_at?: string | null
          source_reward_movement_id: string
          status: string
        }
        Update: {
          created_at?: string
          created_by?: string
          customer_id?: string
          id?: string
          order_id?: string
          points_owed?: number
          points_remaining?: number
          settled_at?: string | null
          source_reward_movement_id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "points_debts_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "points_debts_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "finance_customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "points_debts_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "points_debts_source_reward_movement_id_fkey"
            columns: ["source_reward_movement_id"]
            isOneToOne: false
            referencedRelation: "finance_points_movements"
            referencedColumns: ["id"]
          },
        ]
      }
      products: {
        Row: {
          active: boolean
          available: boolean
          category_id: string
          created_at: string
          description: string
          evo_fragments_required: number | null
          evo_from_level: number | null
          evo_to_level: number | null
          evo_weapon_name: string
          featured: boolean
          id: string
          image_url: string
          is_evo_max: boolean
          name: string
          on_sale: boolean
          price_mxn: number
          price_usd: number | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          available?: boolean
          category_id: string
          created_at?: string
          description?: string
          evo_fragments_required?: number | null
          evo_from_level?: number | null
          evo_to_level?: number | null
          evo_weapon_name?: string
          featured?: boolean
          id?: string
          image_url?: string
          is_evo_max?: boolean
          name: string
          on_sale?: boolean
          price_mxn: number
          price_usd?: number | null
        }
        Update: {
          active?: boolean
          available?: boolean
          category_id?: string
          created_at?: string
          description?: string
          evo_fragments_required?: number | null
          evo_from_level?: number | null
          evo_to_level?: number | null
          evo_weapon_name?: string
          featured?: boolean
          id?: string
          image_url?: string
          is_evo_max?: boolean
          name?: string
          on_sale?: boolean
          price_mxn?: number
          price_usd?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "products_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
        ]
      }
      profile_avatars: {
        Row: {
          id: string
          name: string
          image_url: string
          active: boolean
          sort_order: number
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          name: string
          image_url: string
          active?: boolean
          sort_order?: number
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          name?: string
          image_url?: string
          active?: boolean
          sort_order?: number
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          customer_code: string
          email: string
          free_fire_id: string
          free_fire_nickname: string
          free_fire_region: string
          free_fire_verified_at: string | null
          full_name: string
          id: string
          phone: string
          username: string
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          created_at?: string
          customer_code?: string
          email: string
          free_fire_id?: string
          free_fire_nickname?: string
          free_fire_region?: string
          free_fire_verified_at?: string | null
          full_name?: string
          id: string
          phone?: string
          username: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          customer_code?: string
          email?: string
          free_fire_id?: string
          free_fire_nickname?: string
          free_fire_region?: string
          free_fire_verified_at?: string | null
          full_name?: string
          id?: string
          phone?: string
          username?: string
        }
        Relationships: []
      }
      site_banners: {
        Row: {
          active: boolean
          cta_label: string
          description: string
          eyebrow: string
          id: string
          image_url: string
          link_url: string
          product_id: string | null
          sort_order: number
          title: string
          created_at: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          cta_label?: string
          description?: string
          eyebrow?: string
          id?: string
          image_url?: string
          link_url?: string
          product_id?: string | null
          sort_order?: number
          title: string
          created_at?: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          cta_label?: string
          description?: string
          eyebrow?: string
          id?: string
          image_url?: string
          link_url?: string
          product_id?: string | null
          sort_order?: number
          title?: string
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "site_banners_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      store_settings: {
        Row: {
          evo_max_enabled: boolean
          id: boolean
          logo_url: string
          maintenance_enabled: boolean
          maintenance_message: string
          mxn_per_usd: number | null
          payment_instructions: string
          payment_method: string
          support_email: string
          whatsapp: string
        }
        ComputedFields: never
        Insert: {
          evo_max_enabled?: boolean
          id?: boolean
          logo_url?: string
          maintenance_enabled?: boolean
          maintenance_message?: string
          mxn_per_usd?: number | null
          payment_instructions?: string
          payment_method?: string
          support_email?: string
          whatsapp?: string
        }
        Update: {
          evo_max_enabled?: boolean
          id?: boolean
          logo_url?: string
          maintenance_enabled?: boolean
          maintenance_message?: string
          mxn_per_usd?: number | null
          payment_instructions?: string
          payment_method?: string
          support_email?: string
          whatsapp?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_roles_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      admin_archive_payment_method: {
        Args: { _id: string }
        Returns: undefined
      }
      admin_save_payment_method: {
        Args: {
          _active: boolean
          _description: string
          _id: string
          _instructions: string
          _message: string
          _name: string
          _receiving_details: string
          _scope: string
          _slug: string
          _sort_order: number
          _supported_currencies: string[]
        }
        Returns: string
      }
      admin_set_finance_module_enabled: {
        Args: { _code: string; _enabled: boolean }
        Returns: undefined
      }
      admin_set_payment_method_order: {
        Args: { _id: string; _sort_order: number }
        Returns: undefined
      }
      bestselling_products: {
        Args: Record<PropertyKey, never>
        Returns: {
          product_id: string
          units: number
        }[]
      }
      checkout_points: {
        Args: {
          _currency: string
          _key: string
          _ld: string
          _method: string
          _points: number
        }
        Returns: string
      }
      checkout_wallet: {
        Args: {
          _currency: string
          _key: string
          _ld: string
          _method: string
          _points: number
          _referral_code?: string | null
          _use_promo: boolean
          _use_referral?: boolean
          _use_real: boolean
        }
        Returns: string
      }
      commerce_checkout: {
        Args: {
          _currency: string
          _key: string
          _ld: string
          _method: string
          _points: number
          _use_promo: boolean
          _use_real: boolean
        }
        Returns: string
      }
      confirm_external_refund: {
        Args: {
          _evidence_hash: string
          _evidence_path: string
          _key: string
          _order_id: string
          _reference: string
        }
        Returns: undefined
      }
      finance_can_read: { Args: { _customer: string }; Returns: boolean }
      finance_ensure_customer: { Args: { _profile?: string }; Returns: string }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      maintenance_can_access: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      maintenance_require_access: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      pay_admin_overview: { Args: Record<PropertyKey, never>; Returns: Json }
      pay_overview: { Args: Record<PropertyKey, never>; Returns: Json }
      set_profile_avatar: { Args: { _avatar_id: string | null }; Returns: string | null }
      pay_record_payment: {
        Args: { _installment: string; _reference: string }
        Returns: boolean
      }
      pay_request_credit: {
        Args: { _details?: Json; _idempotency_key: string }
        Returns: string
      }
      pay_request_plan: {
        Args: {
          _details?: Json
          _idempotency_key: string
          _initial_payment: number
          _plan_code: string
          _principal: number
        }
        Returns: string
      }
      pay_review_request: {
        Args: { _approve: boolean; _request: string; _resolution?: string }
        Returns: string
      }
      pay_set_credit_limit: {
        Args: {
          _customer: string
          _limit: number
          _suspended?: boolean
          _tier?: string
        }
        Returns: boolean
      }
      referral_checkout_status: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      points_adjust: {
        Args: {
          _customer: string
          _delta: number
          _key: string
          _reason: string
        }
        Returns: string
      }
      points_admin_overview: { Args: Record<PropertyKey, never>; Returns: Json }
      points_balance: { Args: { _customer: string }; Returns: number }
      points_config: { Args: Record<PropertyKey, never>; Returns: Json }
      points_debt: { Args: { _customer: string }; Returns: number }
      points_overview: { Args: Record<PropertyKey, never>; Returns: Json }
      points_process_order: {
        Args: { _actor: string; _order: string }
        Returns: undefined
      }
      points_quote: {
        Args: { _currency: string; _points?: number }
        Returns: Json
      }
      points_register_referral: {
        Args: { _code: string; _profile: string }
        Returns: undefined
      }
      points_reverse_order: {
        Args: { _order: string; _reason: string }
        Returns: undefined
      }
      points_save_config: { Args: { _config: Json }; Returns: undefined }
      points_sync_order: { Args: { _order: string }; Returns: undefined }
      points_write: {
        Args: {
          _actor: string
          _customer: string
          _delta: number
          _key: string
          _meta?: Json
          _order?: string
          _reason: string
          _reverses?: string
          _type: string
        }
        Returns: string
      }
      reject_external_refund: {
        Args: { _key: string; _order_id: string; _reason: string }
        Returns: undefined
      }
      reject_payment: {
        Args: { _order_id: string; _reason: string }
        Returns: undefined
      }
      report_payment: {
        Args: { _order_id: string; _receipt: string; _reference: string }
        Returns: undefined
      }
      request_external_refund: {
        Args: { _key: string; _order_id: string; _reason: string }
        Returns: undefined
      }
      set_order_status: {
        Args: {
          _order_id: string
          _status: Database["public"]["Enums"]["order_status"]
        }
        Returns: undefined
      }
      set_order_status_with_reason: {
        Args: {
          _order_id: string
          _reason: string
          _status: Database["public"]["Enums"]["order_status"]
        }
        Returns: undefined
      }
      wallet_adjust: {
        Args: {
          _bucket: string
          _customer: string
          _delta: number
          _key: string
          _kind: string
          _reason: string
        }
        Returns: string
      }
      wallet_admin_overview: { Args: Record<PropertyKey, never>; Returns: Json }
      wallet_balance: {
        Args: { _bucket: string; _currency: string; _customer: string }
        Returns: number
      }
      wallet_config: { Args: Record<PropertyKey, never>; Returns: Json }
      wallet_overview: { Args: Record<PropertyKey, never>; Returns: Json }
      wallet_quote: {
        Args: {
          _currency: string
          _points: number
          _use_promo: boolean
          _use_real: boolean
        }
        Returns: Json
      }
      wallet_request_recharge: {
        Args: {
          _amount: number
          _key: string
          _method: string
          _receipt: string
          _reference: string
        }
        Returns: string
      }
      wallet_reverse_order: {
        Args: { _order: string; _reason: string }
        Returns: undefined
      }
      wallet_review_recharge: {
        Args: { _approve: boolean; _request: string; _resolution: string }
        Returns: string
      }
      wallet_save_config: { Args: { _config: Json }; Returns: undefined }
      wallet_write: {
        Args: {
          _actor: string
          _bucket: string
          _currency: string
          _customer: string
          _delta: number
          _key: string
          _meta?: Json
          _order?: string
          _reason: string
          _reverses?: string
          _type: string
        }
        Returns: string
      }
    }
    Enums: {
      app_role: "admin" | "user"
      order_status:
        | "Pendiente de pago"
        | "Pago en revisión"
        | "Pago confirmado"
        | "En proceso"
        | "Completado"
        | "Cancelado"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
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
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["admin", "user"],
      order_status: [
        "Pendiente de pago",
        "Pago en revisión",
        "Pago confirmado",
        "En proceso",
        "Completado",
        "Cancelado",
      ],
    },
  },
} as const
