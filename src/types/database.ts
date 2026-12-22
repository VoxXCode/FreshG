import type { Category, IngredientStatus, StorageLocation } from '@/types/ingredient';
import type { AppLanguage, NotificationPreferences } from '@/utils/preferences-storage';

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          email: string | null;
          full_name: string;
          avatar_url: string | null;
          member_code: string | null;
          membership_tier: string;
          saved_amount_idr: number;
          rescued_items: number;
          success_rate: number;
          co2_prevented_kg: number;
          percentile_rank: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          email?: string | null;
          full_name?: string;
          avatar_url?: string | null;
          member_code?: string | null;
          membership_tier?: string;
          saved_amount_idr?: number;
          rescued_items?: number;
          success_rate?: number;
          co2_prevented_kg?: number;
          percentile_rank?: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          email?: string | null;
          full_name?: string;
          avatar_url?: string | null;
          member_code?: string | null;
          membership_tier?: string;
          saved_amount_idr?: number;
          rescued_items?: number;
          success_rate?: number;
          co2_prevented_kg?: number;
          percentile_rank?: number;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      ingredients: {
        Row: {
          id: string;
          user_id: string;
          name: string;
          category: Category;
          storage_location: StorageLocation;
          added_date: string;
          expiry_date: string;
          total_days: number;
          status: IngredientStatus;
          quantity: string | null;
          price: number | null;
          note: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          name: string;
          category: Category;
          storage_location?: StorageLocation;
          added_date?: string;
          expiry_date: string;
          total_days?: number;
          status?: IngredientStatus;
          quantity?: string | null;
          price?: number | null;
          note?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          name?: string;
          category?: Category;
          storage_location?: StorageLocation;
          added_date?: string;
          expiry_date?: string;
          total_days?: number;
          status?: IngredientStatus;
          quantity?: string | null;
          price?: number | null;
          note?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      todos: {
        Row: {
          id: number;
          user_id: string;
          title: string;
          completed: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: number;
          user_id: string;
          title: string;
          completed?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: number;
          user_id?: string;
          title?: string;
          completed?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      user_preferences: {
        Row: {
          user_id: string;
          is_dark: boolean;
          language: AppLanguage;
          notifications: NotificationPreferences;
          favorite_tip_ids: Record<string, boolean>;
          updated_at: string;
        };
        Insert: {
          user_id: string;
          is_dark?: boolean;
          language?: AppLanguage;
          notifications?: NotificationPreferences;
          favorite_tip_ids?: Record<string, boolean>;
          updated_at?: string;
        };
        Update: {
          user_id?: string;
          is_dark?: boolean;
          language?: AppLanguage;
          notifications?: NotificationPreferences;
          favorite_tip_ids?: Record<string, boolean>;
          updated_at?: string;
        };
        Relationships: [];
      };
      notifications: {
        Row: {
          id: string;
          user_id: string;
          dedupe_key: string | null;
          title: string;
          subtitle: string;
          icon_name: string;
          icon_color: string;
          icon_bg: string;
          unread: boolean;
          target_screen: string | null;
          has_actions: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          dedupe_key?: string | null;
          title: string;
          subtitle: string;
          icon_name?: string;
          icon_color?: string;
          icon_bg?: string;
          unread?: boolean;
          target_screen?: string | null;
          has_actions?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          dedupe_key?: string | null;
          title?: string;
          subtitle?: string;
          icon_name?: string;
          icon_color?: string;
          icon_bg?: string;
          unread?: boolean;
          target_screen?: string | null;
          has_actions?: boolean;
          created_at?: string;
        };
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}
