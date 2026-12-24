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
    PostgrestVersion: "17.2"
  }
  public: {
    Tables: {
      event_gallery: {
        Row: {
          category: string
          created_at: string
          event_date: string | null
          id: string
          image_url: string
          title: string
        }
        ComputedFields: never
        Insert: {
          category: string
          created_at?: string
          event_date?: string | null
          id?: string
          image_url: string
          title: string
        }
        Update: {
          category?: string
          created_at?: string
          event_date?: string | null
          id?: string
          image_url?: string
          title?: string
        }
        Relationships: []
      }
      pegue_monte_themes: {
        Row: {
          active: boolean
          category: string
          created_at: string
          id: string
          name: string
          palette_colors: string[]
          panel_image_url: string | null
          sort_order: number
          theme_price: number
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          category?: string
          created_at?: string
          id?: string
          name: string
          palette_colors?: string[]
          panel_image_url?: string | null
          sort_order?: number
          theme_price?: number
        }
        Update: {
          active?: boolean
          category?: string
          created_at?: string
          id?: string
          name?: string
          palette_colors?: string[]
          panel_image_url?: string | null
          sort_order?: number
          theme_price?: number
        }
        Relationships: []
      }
      products: {
        Row: {
          category: string
          created_at: string
          description: string
          id: string
          image_url: string | null
          images: string[]
          kit_items: NonNullable<Json>
          name: string
          price: number
          sale_price: number | null
          sku_code: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          category: string
          created_at?: string
          description?: string
          id?: string
          image_url?: string | null
          images?: string[]
          kit_items?: NonNullable<Json>
          name: string
          price?: number
          sale_price?: number | null
          sku_code: string
          sort_order?: number
        }
        Update: {
          category?: string
          created_at?: string
          description?: string
          id?: string
          image_url?: string | null
          images?: string[]
          kit_items?: NonNullable<Json>
          name?: string
          price?: number
          sale_price?: number | null
          sku_code?: string
          sort_order?: number
        }
        Relationships: []
      }
      rental_pieces: {
        Row: {
          builder_enabled: boolean
          category: string
          colors: string[]
          created_at: string
          default_width_pct: number
          id: string
          image_url: string | null
          is_neutral: boolean
          layer_order: number
          name: string
          notes: string | null
          piece_shape: string
          unit_price: number
        }
        ComputedFields: never
        Insert: {
          builder_enabled?: boolean
          category?: string
          colors?: string[]
          created_at?: string
          default_width_pct?: number
          id?: string
          image_url?: string | null
          is_neutral?: boolean
          layer_order?: number
          name: string
          notes?: string | null
          piece_shape?: string
          unit_price?: number
        }
        Update: {
          builder_enabled?: boolean
          category?: string
          colors?: string[]
          created_at?: string
          default_width_pct?: number
          id?: string
          image_url?: string | null
          is_neutral?: boolean
          layer_order?: number
          name?: string
          notes?: string | null
          piece_shape?: string
          unit_price?: number
        }
        Relationships: []
      }
      store_settings: {
        Row: {
          builder_bg_url: string | null
          hero_eyebrow: string
          hero_image_url: string | null
          hero_subtitle: string
          hero_title: string
          id: number
          instagram: string
          service_area: string
          service_hours: string
          service_images: Json | null
          service_info: string
          updated_at: string
          whatsapp: string
        }
        ComputedFields: never
        Insert: {
          builder_bg_url?: string | null
          hero_eyebrow: string
          hero_image_url?: string | null
          hero_subtitle: string
          hero_title: string
          id?: number
          instagram: string
          service_area: string
          service_hours: string
          service_images?: Json | null
          service_info: string
          updated_at?: string
          whatsapp: string
        }
        Update: {
          builder_bg_url?: string | null
          hero_eyebrow?: string
          hero_image_url?: string | null
          hero_subtitle?: string
          hero_title?: string
          id?: number
          instagram?: string
          service_area?: string
          service_hours?: string
          service_images?: Json | null
          service_info?: string
          updated_at?: string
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
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
    }
    Enums: {
      app_role: "admin" | "user"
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
    },
  },
} as const
