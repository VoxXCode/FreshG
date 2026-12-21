import { getSupabaseClient } from '@/lib/supabase';
import type { Database } from '@/types/database';
import type { Ingredient, IngredientStatus, Category, StorageLocation } from '@/types/ingredient';
import type { TodoItem } from '@/types/todo';
import { DEFAULT_AVATAR_URL, type UpdateUserProfileInput, type UserProfile } from '@/types/user';
import {
  DEFAULT_PREFERENCES,
  type AppPreferences,
  type NotificationPreferences,
} from '@/utils/preferences-storage';
import type { ActivityNotificationItem, AddNotificationInput, NotificationIconName } from '@/context/notification-context';

type ProfileRow = Database['public']['Tables']['profiles']['Row'];
type IngredientRow = Database['public']['Tables']['ingredients']['Row'];
type TodoRow = Database['public']['Tables']['todos']['Row'];
type PreferencesRow = Database['public']['Tables']['user_preferences']['Row'];
type NotificationRow = Database['public']['Tables']['notifications']['Row'];

function mapProfileRow(row: ProfileRow, fallbackEmail?: string): UserProfile {
  const code = row.member_code || `FG-${row.id.replace(/-/g, '').slice(0, 6).toUpperCase()}`;
  return {
    id: row.id,
    name: row.full_name || (row.email ?? fallbackEmail ?? 'Pengguna FreshG').split('@')[0],
    email: row.email ?? fallbackEmail ?? '',
    avatarUrl: row.avatar_url || DEFAULT_AVATAR_URL,
    memberId: code.startsWith('#') ? code : `#${code}`,
    membershipLabel: row.membership_tier || 'Member FreshG',
    impact: {
      savedAmount: Number(row.saved_amount_idr ?? 0),
      rescuedItems: Number(row.rescued_items ?? 0),
      successPercent: Number(row.success_rate ?? 0),
      co2PreventedKg: Number(row.co2_prevented_kg ?? 0),
      topPercentile: Number(row.percentile_rank ?? 50),
    },
  };
}

function mapIngredientRow(row: IngredientRow): Ingredient {
  return {
    id: row.id,
    name: row.name,
    category: row.category,
    storageLocation: row.storage_location,
    addedDate: new Date(row.added_date),
    expiryDate: new Date(row.expiry_date),
    totalDays: row.total_days,
    status: row.status,
    quantity: row.quantity ?? undefined,
    note: row.note ?? undefined,
  };
}

function mapTodoRow(row: TodoRow): TodoItem {
  return {
    id: row.id,
    userId: row.user_id,
    title: row.title,
    completed: row.completed,
  };
}

function mapPreferencesRow(row: PreferencesRow): AppPreferences {
  const rawNotif = row.notifications as Partial<NotificationPreferences> | null | undefined;
  return {
    isDark: Boolean(row.is_dark),
    language:
      row.language === 'Indonesia' || row.language === 'English'
        ? row.language
        : DEFAULT_PREFERENCES.language,
    notifications: {
      ...DEFAULT_PREFERENCES.notifications,
      ...(rawNotif && typeof rawNotif === 'object' ? rawNotif : {}),
    },
    favoriteTipIds:
      row.favorite_tip_ids && typeof row.favorite_tip_ids === 'object'
        ? row.favorite_tip_ids
        : {},
  };
}

function mapNotificationRow(row: NotificationRow): ActivityNotificationItem {
  return {
    id: row.id,
    dedupeKey: row.dedupe_key ?? undefined,
    title: row.title,
    subtitle: row.subtitle,
    createdAt: Date.parse(row.created_at) || Date.now(),
    iconName: row.icon_name as NotificationIconName,
    iconColor: row.icon_color,
    iconBg: row.icon_bg,
    unread: row.unread,
    targetScreen: row.target_screen ?? undefined,
    hasActions: row.has_actions,
  };
}

export const supabaseService = {
  async getOrCreateProfile(
    userId: string,
    email?: string | null,
    fallbackName?: string | null
  ): Promise<UserProfile> {
    const client = getSupabaseClient();
    const { data, error } = await client
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .maybeSingle();

    if (error) throw error;
    if (data) return mapProfileRow(data, email ?? undefined);

    const memberCode = `FG-${userId.replace(/-/g, '').slice(0, 6).toUpperCase()}`;
    const displayName =
      fallbackName?.trim() || (email ?? 'Pengguna FreshG').split('@')[0];

    const { data: created, error: insertError } = await client
      .from('profiles')
      .insert({
        id: userId,
        email: email ?? null,
        full_name: displayName,
        member_code: memberCode,
      })
      .select('*')
      .single();

    if (insertError) throw insertError;
    return mapProfileRow(created, email ?? undefined);
  },

  async updateProfile(userId: string, updates: UpdateUserProfileInput): Promise<UserProfile> {
    const client = getSupabaseClient();
    const patch: Database['public']['Tables']['profiles']['Update'] = {};
    if (updates.name?.trim()) patch.full_name = updates.name.trim();
    if (updates.email?.trim()) patch.email = updates.email.trim();
    if (updates.avatarUrl?.trim()) patch.avatar_url = updates.avatarUrl.trim();

    const { data, error } = await client
      .from('profiles')
      .update(patch)
      .eq('id', userId)
      .select('*')
      .single();

    if (error) throw error;
    return mapProfileRow(data);
  },

  async listIngredients(userId: string): Promise<Ingredient[]> {
    const client = getSupabaseClient();
    const { data, error } = await client
      .from('ingredients')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });

    if (error) throw error;
    return (data ?? []).map(mapIngredientRow);
  },

  async createIngredient(
    userId: string,
    input: {
      name: string;
      category: Category;
      storageLocation: StorageLocation;
      addedDate: Date;
      expiryDate: Date;
      totalDays: number;
      status: IngredientStatus;
      quantity?: string;
      note?: string;
    }
  ): Promise<Ingredient> {
    const client = getSupabaseClient();
    const { data, error } = await client
      .from('ingredients')
      .insert({
        user_id: userId,
        name: input.name,
        category: input.category,
        storage_location: input.storageLocation,
        added_date: input.addedDate.toISOString(),
        expiry_date: input.expiryDate.toISOString(),
        total_days: input.totalDays,
        status: input.status,
        quantity: input.quantity ?? null,
        note: input.note ?? null,
      })
      .select('*')
      .single();

    if (error) throw error;
    return mapIngredientRow(data);
  },

  async updateIngredient(
    userId: string,
    id: string,
    updates: Partial<Pick<Ingredient, 'name' | 'quantity' | 'storageLocation' | 'category' | 'status'>>
  ): Promise<Ingredient> {
    const client = getSupabaseClient();
    const patch: Database['public']['Tables']['ingredients']['Update'] = {};
    if (updates.name !== undefined) patch.name = updates.name.trim();
    if (updates.quantity !== undefined) patch.quantity = updates.quantity?.trim() || null;
    if (updates.storageLocation !== undefined) patch.storage_location = updates.storageLocation;
    if (updates.category !== undefined) patch.category = updates.category;
    if (updates.status !== undefined) patch.status = updates.status;

    const { data, error } = await client
      .from('ingredients')
      .update(patch)
      .eq('id', id)
      .eq('user_id', userId)
      .select('*')
      .single();

    if (error) throw error;
    return mapIngredientRow(data);
  },

  async deleteIngredient(userId: string, id: string): Promise<void> {
    const client = getSupabaseClient();
    const { error } = await client
      .from('ingredients')
      .delete()
      .eq('id', id)
      .eq('user_id', userId);

    if (error) throw error;
  },

  async listTodos(userId: string): Promise<TodoItem[]> {
    const client = getSupabaseClient();
    const { data, error } = await client
      .from('todos')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });

    if (error) throw error;
    return (data ?? []).map(mapTodoRow);
  },

  async createTodo(userId: string, title: string): Promise<TodoItem> {
    const client = getSupabaseClient();
    const { data, error } = await client
      .from('todos')
      .insert({
        user_id: userId,
        title: title.trim(),
        completed: false,
      })
      .select('*')
      .single();

    if (error) throw error;
    return mapTodoRow(data);
  },

  async updateTodoStatus(userId: string, id: number, completed: boolean): Promise<TodoItem> {
    const client = getSupabaseClient();
    const { data, error } = await client
      .from('todos')
      .update({ completed })
      .eq('id', id)
      .eq('user_id', userId)
      .select('*')
      .single();

    if (error) throw error;
    return mapTodoRow(data);
  },

  async deleteTodo(userId: string, id: number): Promise<void> {
    const client = getSupabaseClient();
    const { error } = await client
      .from('todos')
      .delete()
      .eq('id', id)
      .eq('user_id', userId);

    if (error) throw error;
  },

  async getPreferences(userId: string): Promise<AppPreferences | null> {
    const client = getSupabaseClient();
    const { data, error } = await client
      .from('user_preferences')
      .select('*')
      .eq('user_id', userId)
      .maybeSingle();

    if (error) throw error;
    return data ? mapPreferencesRow(data) : null;
  },

  async upsertPreferences(userId: string, prefs: AppPreferences): Promise<void> {
    const client = getSupabaseClient();
    const { error } = await client.from('user_preferences').upsert(
      {
        user_id: userId,
        is_dark: prefs.isDark,
        language: prefs.language,
        notifications: prefs.notifications,
        favorite_tip_ids: prefs.favoriteTipIds,
      },
      { onConflict: 'user_id' }
    );

    if (error) throw error;
  },

  async listNotifications(userId: string): Promise<ActivityNotificationItem[]> {
    const client = getSupabaseClient();
    const { data, error } = await client
      .from('notifications')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(60);

    if (error) throw error;
    return (data ?? []).map(mapNotificationRow);
  },

  async createNotification(
    userId: string,
    input: AddNotificationInput
  ): Promise<ActivityNotificationItem | null> {
    const client = getSupabaseClient();
    const payload: Database['public']['Tables']['notifications']['Insert'] = {
      user_id: userId,
      dedupe_key: input.dedupeKey ?? null,
      title: input.title,
      subtitle: input.subtitle,
      icon_name: input.iconName,
      icon_color: input.iconColor,
      icon_bg: input.iconBg,
      unread: true,
      target_screen: input.targetScreen ?? null,
      has_actions: Boolean(input.hasActions),
    };

    const { data, error } = await client
      .from('notifications')
      .insert(payload)
      .select('*')
      .single();

    if (error) {
      if (error.code === '23505') return null;
      throw error;
    }
    return mapNotificationRow(data);
  },

  async markNotificationRead(userId: string, id: string): Promise<void> {
    const client = getSupabaseClient();
    const { error } = await client
      .from('notifications')
      .update({ unread: false })
      .eq('id', id)
      .eq('user_id', userId);

    if (error) throw error;
  },

  async markAllNotificationsRead(userId: string): Promise<void> {
    const client = getSupabaseClient();
    const { error } = await client
      .from('notifications')
      .update({ unread: false })
      .eq('user_id', userId)
      .eq('unread', true);

    if (error) throw error;
  },

  async clearNotifications(userId: string): Promise<void> {
    const client = getSupabaseClient();
    const { error } = await client.from('notifications').delete().eq('user_id', userId);
    if (error) throw error;
  },

  async deleteUserData(userId: string): Promise<void> {
    const client = getSupabaseClient();
    await Promise.all([
      client.from('ingredients').delete().eq('user_id', userId),
      client.from('todos').delete().eq('user_id', userId),
      client.from('notifications').delete().eq('user_id', userId),
      client.from('user_preferences').delete().eq('user_id', userId),
      client.from('profiles').delete().eq('id', userId),
    ]);
  },
};
