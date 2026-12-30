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
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      audit_log: {
        Row: {
          action: string
          actor_email: string | null
          actor_id: string | null
          category: string
          created_at: string
          details: NonNullable<Json>
          id: string
          order_id: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_email?: string | null
          actor_id?: string | null
          category: string
          created_at?: string
          details?: NonNullable<Json>
          id?: string
          order_id?: string | null
        }
        Update: {
          action?: string
          actor_email?: string | null
          actor_id?: string | null
          category?: string
          created_at?: string
          details?: NonNullable<Json>
          id?: string
          order_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "audit_log_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      credentials: {
        Row: {
          control_panel: string | null
          created_at: string
          id: string
          login_url: string
          nameservers: string[]
          notes: string | null
          order_id: string
          password: string
          server_ip: string | null
          user_id: string
          username: string
        }
        ComputedFields: never
        Insert: {
          control_panel?: string | null
          created_at?: string
          id?: string
          login_url: string
          nameservers?: string[]
          notes?: string | null
          order_id: string
          password: string
          server_ip?: string | null
          user_id: string
          username: string
        }
        Update: {
          control_panel?: string | null
          created_at?: string
          id?: string
          login_url?: string
          nameservers?: string[]
          notes?: string | null
          order_id?: string
          password?: string
          server_ip?: string | null
          user_id?: string
          username?: string
        }
        Relationships: [
          {
            foreignKeyName: "credentials_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      integration_settings: {
        Row: {
          key: string
          updated_at: string
          updated_by: string | null
          value: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          key: string
          updated_at?: string
          updated_by?: string | null
          value?: NonNullable<Json>
        }
        Update: {
          key?: string
          updated_at?: string
          updated_by?: string | null
          value?: NonNullable<Json>
        }
        Relationships: []
      }
      ledger_entries: {
        Row: {
          amount_inr: number
          category: string
          created_at: string
          created_by: string | null
          entry_date: string
          id: string
          kind: string
          note: string | null
          party: string | null
          payment_mode: string | null
        }
        ComputedFields: never
        Insert: {
          amount_inr: number
          category?: string
          created_at?: string
          created_by?: string | null
          entry_date?: string
          id?: string
          kind: string
          note?: string | null
          party?: string | null
          payment_mode?: string | null
        }
        Update: {
          amount_inr?: number
          category?: string
          created_at?: string
          created_by?: string | null
          entry_date?: string
          id?: string
          kind?: string
          note?: string | null
          party?: string | null
          payment_mode?: string | null
        }
        Relationships: []
      }
      orders: {
        Row: {
          activated_at: string | null
          amount_inr: number
          billing: NonNullable<Json>
          created_at: string
          domain: string | null
          id: string
          plan_id: string
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          activated_at?: string | null
          amount_inr: number
          billing?: NonNullable<Json>
          created_at?: string
          domain?: string | null
          id?: string
          plan_id: string
          status?: string
          user_id: string
        }
        Update: {
          activated_at?: string | null
          amount_inr?: number
          billing?: NonNullable<Json>
          created_at?: string
          domain?: string | null
          id?: string
          plan_id?: string
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "orders_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "plans"
            referencedColumns: ["id"]
          },
        ]
      }
      plans: {
        Row: {
          category: string
          features: string[]
          id: string
          name: string
          popular: boolean
          price_inr: number
          sort_order: number
          specs: NonNullable<Json>
          tagline: string | null
        }
        ComputedFields: never
        Insert: {
          category: string
          features?: string[]
          id: string
          name: string
          popular?: boolean
          price_inr: number
          sort_order?: number
          specs?: NonNullable<Json>
          tagline?: string | null
        }
        Update: {
          category?: string
          features?: string[]
          id?: string
          name?: string
          popular?: boolean
          price_inr?: number
          sort_order?: number
          specs?: NonNullable<Json>
          tagline?: string | null
        }
        Relationships: []
      }
      profiles: {
        Row: {
          address1: string | null
          address2: string | null
          city: string | null
          company: string | null
          country: string | null
          created_at: string
          email: string | null
          first_name: string | null
          full_name: string | null
          id: string
          last_name: string | null
          phone: string | null
          postcode: string | null
          state: string | null
          whatsapp: string | null
        }
        ComputedFields: never
        Insert: {
          address1?: string | null
          address2?: string | null
          city?: string | null
          company?: string | null
          country?: string | null
          created_at?: string
          email?: string | null
          first_name?: string | null
          full_name?: string | null
          id: string
          last_name?: string | null
          phone?: string | null
          postcode?: string | null
          state?: string | null
          whatsapp?: string | null
        }
        Update: {
          address1?: string | null
          address2?: string | null
          city?: string | null
          company?: string | null
          country?: string | null
          created_at?: string
          email?: string | null
          first_name?: string | null
          full_name?: string | null
          id?: string
          last_name?: string | null
          phone?: string | null
          postcode?: string | null
          state?: string | null
          whatsapp?: string | null
        }
        Relationships: []
      }
      promo_codes: {
        Row: {
          active: boolean
          category: string | null
          code: string
          created_at: string
          description: string | null
          discount_type: string
          discount_value: number
          expires_at: string | null
          max_discount_inr: number | null
          max_uses: number | null
          min_amount_inr: number
          updated_at: string
          used_count: number
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          category?: string | null
          code: string
          created_at?: string
          description?: string | null
          discount_type?: string
          discount_value: number
          expires_at?: string | null
          max_discount_inr?: number | null
          max_uses?: number | null
          min_amount_inr?: number
          updated_at?: string
          used_count?: number
        }
        Update: {
          active?: boolean
          category?: string | null
          code?: string
          created_at?: string
          description?: string | null
          discount_type?: string
          discount_value?: number
          expires_at?: string | null
          max_discount_inr?: number | null
          max_uses?: number | null
          min_amount_inr?: number
          updated_at?: string
          used_count?: number
        }
        Relationships: []
      }
      site_settings: {
        Row: {
          key: string
          updated_at: string
          updated_by: string | null
          value: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          key: string
          updated_at?: string
          updated_by?: string | null
          value?: NonNullable<Json>
        }
        Update: {
          key?: string
          updated_at?: string
          updated_by?: string | null
          value?: NonNullable<Json>
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      wallet_topups: {
        Row: {
          admin_note: string | null
          amount_inr: number
          amount_usdt: number
          created_at: string
          id: string
          network: string
          rate_inr: number
          reviewed_at: string | null
          reviewed_by: string | null
          screenshot_path: string
          status: string
          tx_hash: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          admin_note?: string | null
          amount_inr: number
          amount_usdt: number
          created_at?: string
          id?: string
          network?: string
          rate_inr: number
          reviewed_at?: string | null
          reviewed_by?: string | null
          screenshot_path: string
          status?: string
          tx_hash: string
          user_id: string
        }
        Update: {
          admin_note?: string | null
          amount_inr?: number
          amount_usdt?: number
          created_at?: string
          id?: string
          network?: string
          rate_inr?: number
          reviewed_at?: string | null
          reviewed_by?: string | null
          screenshot_path?: string
          status?: string
          tx_hash?: string
          user_id?: string
        }
        Relationships: []
      }
      wallet_transactions: {
        Row: {
          amount_inr: number
          created_at: string
          id: string
          kind: string
          note: string | null
          order_id: string | null
          topup_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount_inr: number
          created_at?: string
          id?: string
          kind: string
          note?: string | null
          order_id?: string | null
          topup_id?: string | null
          user_id: string
        }
        Update: {
          amount_inr?: number
          created_at?: string
          id?: string
          kind?: string
          note?: string | null
          order_id?: string | null
          topup_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "wallet_transactions_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "wallet_transactions_topup_id_fkey"
            columns: ["topup_id"]
            isOneToOne: false
            referencedRelation: "wallet_topups"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      wallet_approve_topup: {
        Args: {
          _admin: string
          _amount_inr: number
          _note: string
          _topup: string
        }
        Returns: number
      }
      wallet_balance: { Args: Record<PropertyKey, never>; Returns: number }
      wallet_pay_order: {
        Args: { _order: string; _user: string }
        Returns: number
      }
    }
    Enums: {
      app_role: "admin" | "user" | "support" | "billing"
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
      app_role: ["admin", "user", "support", "billing"],
    },
  },
} as const
