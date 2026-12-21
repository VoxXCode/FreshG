import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { useAuth } from '@/hooks/use-auth';
import { isSupabaseConfigured } from '@/lib/supabase';
import { supabaseService } from '@/data/services/supabase-service';
import {
  preferencesStorage,
  type AppLanguage,
  type AppPreferences,
  type NotificationPreferences,
} from '@/utils/preferences-storage';

interface PreferencesContextValue {
  preferences: AppPreferences;
  isHydrated: boolean;
  setIsDark: (updater: boolean | ((prev: boolean) => boolean)) => void;
  setLanguage: (updater: AppLanguage | ((prev: AppLanguage) => AppLanguage)) => void;
  setNotificationSetting: (key: keyof NotificationPreferences, value: boolean) => void;
  toggleFavoriteTip: (id: string) => void;
  flushPreferences: () => Promise<void>;
}

const PreferencesContext = createContext<PreferencesContextValue | null>(null);

export function PreferencesProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const userId = user?.id ?? null;

  const initialPreferences = preferencesStorage.loadInitialSync();
  const [preferences, setPreferences] = useState<AppPreferences>(initialPreferences);
  const [isHydrated, setIsHydrated] = useState<boolean>(false);
  const preferencesRef = useRef<AppPreferences>(initialPreferences);
  const userIdRef = useRef<string | null>(userId);

  useEffect(() => {
    userIdRef.current = userId;
  }, [userId]);

  useEffect(() => {
    let isMounted = true;

    const hydratePreferences = async () => {
      const stored = await preferencesStorage.load();
      if (!isMounted) return;
      preferencesRef.current = stored;
      setPreferences(stored);

      if (isSupabaseConfigured && userId) {
        try {
          const remote = await supabaseService.getPreferences(userId);
          if (!isMounted) return;
          if (remote) {
            preferencesRef.current = remote;
            setPreferences(remote);
            await preferencesStorage.save(remote);
          } else {
            await supabaseService.upsertPreferences(userId, stored);
          }
        } catch (err) {
          console.warn('[Preferences] Gagal sinkronisasi preferensi Supabase:', err);
        }
      }

      if (isMounted) {
        setIsHydrated(true);
      }
    };

    void hydratePreferences();

    return () => {
      isMounted = false;
    };
  }, [userId]);

  const updateAndPersist = useCallback((computeNext: (prev: AppPreferences) => AppPreferences) => {
    const next = computeNext(preferencesRef.current);
    preferencesRef.current = next;
    setPreferences(next);
    void preferencesStorage.save(next);

    const currentUserId = userIdRef.current;
    if (isSupabaseConfigured && currentUserId) {
      void supabaseService.upsertPreferences(currentUserId, next).catch((err) => {
        console.warn('[Preferences] Gagal menyimpan ke Supabase:', err);
      });
    }
  }, []);

  const setIsDark = useCallback(
    (updater: boolean | ((prev: boolean) => boolean)) => {
      updateAndPersist((prev) => ({
        ...prev,
        isDark: typeof updater === 'function' ? updater(prev.isDark) : updater,
      }));
    },
    [updateAndPersist]
  );

  const setLanguage = useCallback(
    (updater: AppLanguage | ((prev: AppLanguage) => AppLanguage)) => {
      updateAndPersist((prev) => ({
        ...prev,
        language: typeof updater === 'function' ? updater(prev.language) : updater,
      }));
    },
    [updateAndPersist]
  );

  const setNotificationSetting = useCallback(
    (key: keyof NotificationPreferences, value: boolean) => {
      updateAndPersist((prev) => ({
        ...prev,
        notifications: {
          ...prev.notifications,
          [key]: value,
        },
      }));
    },
    [updateAndPersist]
  );

  const toggleFavoriteTip = useCallback(
    (id: string) => {
      updateAndPersist((prev) => ({
        ...prev,
        favoriteTipIds: {
          ...prev.favoriteTipIds,
          [id]: !prev.favoriteTipIds[id],
        },
      }));
    },
    [updateAndPersist]
  );

  const flushPreferences = useCallback(async () => {
    const current = preferencesRef.current;
    await preferencesStorage.save(current);
    const currentUserId = userIdRef.current;
    if (isSupabaseConfigured && currentUserId) {
      try {
        await supabaseService.upsertPreferences(currentUserId, current);
      } catch (err) {
        console.warn('[Preferences] Gagal flush ke Supabase:', err);
      }
    }
  }, []);

  const value: PreferencesContextValue = {
    preferences,
    isHydrated,
    setIsDark,
    setLanguage,
    setNotificationSetting,
    toggleFavoriteTip,
    flushPreferences,
  };

  return <PreferencesContext.Provider value={value}>{children}</PreferencesContext.Provider>;
}

export function usePreferences(): PreferencesContextValue {
  const context = useContext(PreferencesContext);
  if (!context) {
    throw new Error('usePreferences must be used within a PreferencesProvider');
  }
  return context;
}
