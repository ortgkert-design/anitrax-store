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
          quantity: number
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
      finance_audit_log: {
        Row: {
          action: string
          actor_id: string | null
          created_at: string
          customer_id: string | null
          database_role: string
          id: string
          new_data: Json | null
          old_data: Json | null
          record_id: string
          table_name: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          created_at?: string
          customer_id?: string | null
          database_role: string
          id?: string
          new_data?: Json | null
          old_data?: Json | null
          record_id: string
          table_name: string
        }
        Update: {
          action?: string
          actor_id?: string | null
          created_at?: string
          customer_id?: string | null
          database_role?: string
          id?: string
          new_data?: Json | null
          old_data?: Json | null
          record_id?: string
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
          id: string
          profile_id: string
          referral_code: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          profile_id: string
          referral_code?: string
          status?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          profile_id?: string
          referral_code?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "finance_customers_profile_id_fkey"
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
          actor_id: string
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
          actor_id: string
          created_at?: string
          customer_id: string
          id?: string
          idempotency_key: string
          metadata?: NonNullable<Json>
          module: string
          operation_type: string
          order_id?: string | null
          reason: string
          status?: string
          updated_at?: string
        }
        Update: {
          actor_id?: string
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
            foreignKeyName: "finance_operations_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "finance_operations_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "finance_customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "finance_operations_module_fkey"
            columns: ["module"]
            isOneToOne: false
            referencedRelation: "finance_modules"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "finance_operations_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      finance_pay_accounts: {
        Row: {
          created_at: string
          credit_limit: number | null
          currency: string
          customer_id: string
          id: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          credit_limit?: number | null
          currency: string
          customer_id: string
          id?: string
          status?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          credit_limit?: number | null
          currency?: string
          customer_id?: string
          id?: string
          status?: string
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
          amount: number
          created_at: string
          customer_id: string
          due_at: string
          id: string
          installment_number: number
          module: string
          payment_operation_id: string | null
          plan_id: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          customer_id: string
          due_at: string
          id?: string
          installment_number: number
          module?: string
          payment_operation_id?: string | null
          plan_id: string
          status?: string
          updated_at?: string
        }
        Update: {
          amount?: number
          created_at?: string
          customer_id?: string
          due_at?: string
          id?: string
          installment_number?: number
          module?: string
          payment_operation_id?: string | null
          plan_id?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "finance_pay_installments_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "finance_customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "finance_pay_installments_payment_operation_id_customer_id__fkey"
            columns: ["payment_operation_id", "customer_id", "module"]
            isOneToOne: false
            referencedRelation: "finance_operations"
            referencedColumns: ["id", "customer_id", "module"]
          },
          {
            foreignKeyName: "finance_pay_installments_plan_id_customer_id_fkey"
            columns: ["plan_id", "customer_id"]
            isOneToOne: false
            referencedRelation: "finance_pay_plans"
            referencedColumns: ["id", "customer_id"]
          },
        ]
      }
      finance_pay_plans: {
        Row: {
          account_id: string
          created_at: string
          currency: string
          customer_id: string
          id: string
          module: string
          operation_id: string
          principal: number
          request_id: string
          status: string
          terms_version: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          account_id: string
          created_at?: string
          currency: string
          customer_id: string
          id?: string
          module?: string
          operation_id: string
          principal: number
          request_id: string
          status?: string
          terms_version: string
          updated_at?: string
        }
        Update: {
          account_id?: string
          created_at?: string
          currency?: string
          customer_id?: string
          id?: string
          module?: string
          operation_id?: string
          principal?: number
          request_id?: string
          status?: string
          terms_version?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "finance_pay_plans_account_id_customer_id_currency_fkey"
            columns: ["account_id", "customer_id", "currency"]
            isOneToOne: false
            referencedRelation: "finance_pay_accounts"
            referencedColumns: ["id", "customer_id", "currency"]
          },
          {
            foreignKeyName: "finance_pay_plans_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "finance_customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "finance_pay_plans_operation_id_customer_id_module_fkey"
            columns: ["operation_id", "customer_id", "module"]
            isOneToOne: false
            referencedRelation: "finance_operations"
            referencedColumns: ["id", "customer_id", "module"]
          },
          {
            foreignKeyName: "finance_pay_plans_request_id_customer_id_module_fkey"
            columns: ["request_id", "customer_id", "module"]
            isOneToOne: false
            referencedRelation: "finance_requests"
            referencedColumns: ["id", "customer_id", "module"]
          },
        ]
      }
      finance_points_movements: {
        Row: {
          created_at: string
          customer_id: string
          expires_at: string | null
          id: string
          module: string
          operation_id: string
          points_delta: number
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
          points_delta: number
          reverses_id?: string | null
        }
        Update: {
          created_at?: string
          customer_id?: string
          expires_at?: string | null
          id?: string
          module?: string
          operation_id?: string
          points_delta?: number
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
            foreignKeyName: "finance_points_movements_operation_id_customer_id_module_fkey"
            columns: ["operation_id", "customer_id", "module"]
            isOneToOne: false
            referencedRelation: "finance_operations"
            referencedColumns: ["id", "customer_id", "module"]
          },
          {
            foreignKeyName: "finance_points_movements_reverses_id_fkey"
            columns: ["reverses_id"]
            isOneToOne: true
            referencedRelation: "finance_points_movements"
            referencedColumns: ["id"]
          },
        ]
      }
      finance_referrals: {
        Row: {
          created_at: string
          customer_id: string
          id: string
          referral_code: string | null
          referred_customer_id: string
          reward_order_id: string | null
          reward_snapshot: NonNullable<Json>
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          customer_id: string
          id?: string
          referral_code?: string | null
          referred_customer_id: string
          reward_order_id?: string | null
          reward_snapshot?: NonNullable<Json>
          status?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          customer_id?: string
          id?: string
          referral_code?: string | null
          referred_customer_id?: string
          reward_order_id?: string | null
          reward_snapshot?: NonNullable<Json>
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "finance_referrals_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "finance_customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "finance_referrals_referred_customer_id_fkey"
            columns: ["referred_customer_id"]
            isOneToOne: true
            referencedRelation: "finance_customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "finance_referrals_reward_order_id_fkey"
            columns: ["reward_order_id"]
            isOneToOne: false
            referencedRelation: "orders"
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
          {
            foreignKeyName: "finance_requests_module_fkey"
            columns: ["module"]
            isOneToOne: false
            referencedRelation: "finance_modules"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "finance_requests_operation_id_customer_id_module_fkey"
            columns: ["operation_id", "customer_id", "module"]
            isOneToOne: false
            referencedRelation: "finance_operations"
            referencedColumns: ["id", "customer_id", "module"]
          },
          {
            foreignKeyName: "finance_requests_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      finance_trust_assessments: {
        Row: {
          created_at: string
          criteria_version: string
          customer_id: string
          id: string
          level_code: string | null
          module: string
          operation_id: string
          score: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          criteria_version: string
          customer_id: string
          id?: string
          level_code?: string | null
          module?: string
          operation_id: string
          score?: number | null
        }
        Update: {
          created_at?: string
          criteria_version?: string
          customer_id?: string
          id?: string
          level_code?: string | null
          module?: string
          operation_id?: string
          score?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "finance_trust_assessments_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "finance_customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "finance_trust_assessments_operation_id_customer_id_module_fkey"
            columns: ["operation_id", "customer_id", "module"]
            isOneToOne: false
            referencedRelation: "finance_operations"
            referencedColumns: ["id", "customer_id", "module"]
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
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          bucket: string
          created_at?: string
          currency: string
          customer_id: string
          id?: string
          status?: string
          updated_at?: string
        }
        Update: {
          bucket?: string
          created_at?: string
          currency?: string
          customer_id?: string
          id?: string
          status?: string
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
            foreignKeyName: "finance_wallet_movements_account_id_customer_id_fkey"
            columns: ["account_id", "customer_id"]
            isOneToOne: false
            referencedRelation: "finance_wallet_accounts"
            referencedColumns: ["id", "customer_id"]
          },
          {
            foreignKeyName: "finance_wallet_movements_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "finance_customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "finance_wallet_movements_operation_id_customer_id_module_fkey"
            columns: ["operation_id", "customer_id", "module"]
            isOneToOne: false
            referencedRelation: "finance_operations"
            referencedColumns: ["id", "customer_id", "module"]
          },
          {
            foreignKeyName: "finance_wallet_movements_reverses_id_fkey"
            columns: ["reverses_id"]
            isOneToOne: true
            referencedRelation: "finance_wallet_movements"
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
          status: Database["public"]["Enums"]["order_status"]
        }
        ComputedFields: never
        Insert: {
          actor_id: string
          created_at?: string
          id?: string
          order_id: string
          status: Database["public"]["Enums"]["order_status"]
        }
        Update: {
          actor_id?: string
          created_at?: string
          id?: string
          order_id?: string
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
      order_items: {
        Row: {
          id: string
          order_id: string
          product_id: string
          product_name: string
          quantity: number
          unit_price: number
        }
        ComputedFields: never
        Insert: {
          id?: string
          order_id: string
          product_id: string
          product_name: string
          quantity: number
          unit_price: number
        }
        Update: {
          id?: string
          order_id?: string
          product_id?: string
          product_name?: string
          quantity?: number
          unit_price?: number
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
      orders: {
        Row: {
          created_at: string
          currency: string
          free_fire_id: string
          id: string
          order_number: number
          payment_instructions: string
          payment_method: string
          payment_method_id: string | null
          payment_reference: string
          payment_rejection: string
          points_discount_currency: number
          points_discount_mxn: number
          points_redeemed: number
          points_snapshot: NonNullable<Json>
          receipt_path: string
          status: Database["public"]["Enums"]["order_status"]
          total: number
          user_id: string
          wallet_promotional: number
          wallet_recharged: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          currency: string
          free_fire_id: string
          id?: string
          order_number?: never
          payment_instructions?: string
          payment_method: string
          payment_method_id?: string | null
          payment_reference?: string
          payment_rejection?: string
          points_discount_currency?: number
          points_discount_mxn?: number
          points_redeemed?: number
          points_snapshot?: NonNullable<Json>
          receipt_path?: string
          status?: Database["public"]["Enums"]["order_status"]
          total: number
          user_id: string
          wallet_promotional?: number
          wallet_recharged?: number
        }
        Update: {
          created_at?: string
          currency?: string
          free_fire_id?: string
          id?: string
          order_number?: never
          payment_instructions?: string
          payment_method?: string
          payment_method_id?: string | null
          payment_reference?: string
          payment_rejection?: string
          points_discount_currency?: number
          points_discount_mxn?: number
          points_redeemed?: number
          points_snapshot?: NonNullable<Json>
          receipt_path?: string
          status?: Database["public"]["Enums"]["order_status"]
          total?: number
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
          id: string
          instructions: string
          message: string
          name: string
          receiving_details: string
          slug: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          id?: string
          instructions?: string
          message?: string
          name: string
          receiving_details?: string
          slug: string
        }
        Update: {
          active?: boolean
          id?: string
          instructions?: string
          message?: string
          name?: string
          receiving_details?: string
          slug?: string
        }
        Relationships: []
      }
      products: {
        Row: {
          active: boolean
          available: boolean
          category_id: string
          created_at: string
          description: string
          featured: boolean
          id: string
          image_url: string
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
          featured?: boolean
          id?: string
          image_url?: string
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
          featured?: boolean
          id?: string
          image_url?: string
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
      profiles: {
        Row: {
          created_at: string
          customer_code: string
          email: string
          free_fire_id: string
          full_name: string
          id: string
          phone: string
          username: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          customer_code?: string
          email: string
          free_fire_id?: string
          full_name?: string
          id: string
          phone?: string
          username: string
        }
        Update: {
          created_at?: string
          customer_code?: string
          email?: string
          free_fire_id?: string
          full_name?: string
          id?: string
          phone?: string
          username?: string
        }
        Relationships: []
      }
      store_settings: {
        Row: {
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
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      bestselling_products: {
        Args: Record<PropertyKey, never>
        Returns: {
          product_id: string
          units: number
        }[]
      }
      checkout:
        | { Args: { _currency: string; _ld: string }; Returns: string }
        | {
            Args: { _currency: string; _ld: string; _method: string }
            Returns: string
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
          _use_promo: boolean
          _use_real: boolean
        }
        Returns: string
      }
      finance_can_read: { Args: { _customer: string }; Returns: boolean }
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
      points_compensate: {
        Args: { _actor: string; _movement: string; _reason: string }
        Returns: undefined
      }
      points_config: { Args: Record<PropertyKey, never>; Returns: Json }
      points_debt: { Args: { _customer: string }; Returns: number }
      points_expire: {
        Args: { _actor: string; _customer: string }
        Returns: undefined
      }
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
      pay_admin_overview: { Args: Record<PropertyKey, never>; Returns: Json }
      pay_overview: { Args: Record<PropertyKey, never>; Returns: Json }
      pay_record_payment: { Args: { _installment: string; _reference: string }; Returns: boolean }
      pay_request_credit: { Args: { _details?: Json; _idempotency_key: string }; Returns: string }
      pay_request_plan: { Args: { _details?: Json; _idempotency_key: string; _initial_payment: number; _plan_code: string; _principal: number }; Returns: string }
      pay_review_request: { Args: { _approve: boolean; _request: string; _resolution?: string }; Returns: string }
      pay_set_credit_limit: { Args: { _customer: string; _limit: number; _suspended?: boolean; _tier?: string }; Returns: boolean }
      reject_payment: {
        Args: { _order_id: string; _reason: string }
        Returns: undefined
      }
      report_payment:
        | {
            Args: { _order_id: string; _reference: string }
            Returns: undefined
          }
        | {
            Args: { _order_id: string; _receipt: string; _reference: string }
            Returns: undefined
          }
      set_order_status: {
        Args: {
          _order_id: string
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
