import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

const PREFERENCES_STORAGE_KEY = 'freshg_app_preferences_v1';

export type AppLanguage = 'Indonesia' | 'English';

export interface NotificationPreferences {
  generalNotif: boolean;
  sound: boolean;
  vibrate: boolean;
  stockAlerts: boolean;
  recipeTips: boolean;
  shoppingReminder: boolean;
}

export interface AppPreferences {
  isDark: boolean;
  language: AppLanguage;
  notifications: NotificationPreferences;
  favoriteTipIds: Record<string, boolean>;
}

export const DEFAULT_PREFERENCES: AppPreferences = {
  isDark: false,
  language: 'English',
  notifications: {
    generalNotif: true,
    sound: true,
    vibrate: false,
    stockAlerts: true,
    recipeTips: true,
    shoppingReminder: false,
  },
  favoriteTipIds: {},
};

function mergePreferences(raw: Partial<AppPreferences> | null | undefined): AppPreferences {
  if (!raw || typeof raw !== 'object') {
    return DEFAULT_PREFERENCES;
  }

  return {
    isDark: typeof raw.isDark === 'boolean' ? raw.isDark : DEFAULT_PREFERENCES.isDark,
    language:
      raw.language === 'Indonesia' || raw.language === 'English'
        ? raw.language
        : DEFAULT_PREFERENCES.language,
    notifications: {
      ...DEFAULT_PREFERENCES.notifications,
      ...(raw.notifications && typeof raw.notifications === 'object' ? raw.notifications : {}),
    },
    favoriteTipIds:
      raw.favoriteTipIds && typeof raw.favoriteTipIds === 'object' ? raw.favoriteTipIds : {},
  };
}

export const preferencesStorage = {
  loadInitialSync(): AppPreferences {
    if (Platform.OS === 'web' && typeof window !== 'undefined' && window.localStorage) {
      try {
        const raw = window.localStorage.getItem(PREFERENCES_STORAGE_KEY);
        if (raw) {
          return mergePreferences(JSON.parse(raw) as Partial<AppPreferences>);
        }
      } catch {
        // Ignore storage errors on restricted web contexts
      }
    }
    return DEFAULT_PREFERENCES;
  },

  async load(): Promise<AppPreferences> {
    try {
      const raw = await AsyncStorage.getItem(PREFERENCES_STORAGE_KEY);
      if (!raw) {
        return DEFAULT_PREFERENCES;
      }
      const parsed = JSON.parse(raw) as Partial<AppPreferences>;
      return mergePreferences(parsed);
    } catch (error) {
      console.warn('[AsyncStorage] Gagal memuat preferensi aplikasi:', error);
      return DEFAULT_PREFERENCES;
    }
  },

  async save(preferences: AppPreferences): Promise<void> {
    try {
      const serialized = JSON.stringify(preferences);
      if (Platform.OS === 'web' && typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(PREFERENCES_STORAGE_KEY, serialized);
      }
      await AsyncStorage.setItem(PREFERENCES_STORAGE_KEY, serialized);
    } catch (error) {
      console.warn('[AsyncStorage] Gagal menyimpan preferensi aplikasi:', error);
    }
  },
};
