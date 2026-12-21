import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { MaterialCommunityIcons } from '@expo/vector-icons';
import { getDaysUntilExpiry, type Ingredient } from '@/types/ingredient';

const NOTIF_STORAGE_KEY = 'freshg_activity_notifications_v1';

export type NotificationIconName = React.ComponentProps<typeof MaterialCommunityIcons>['name'];

export interface ActivityNotificationItem {
  id: string;
  dedupeKey?: string;
  title: string;
  subtitle: string;
  createdAt: number;
  iconName: NotificationIconName;
  iconColor: string;
  iconBg: string;
  unread: boolean;
  targetScreen?: string;
  hasActions?: boolean;
}

export interface AddNotificationInput {
  id?: string;
  dedupeKey?: string;
  title: string;
  subtitle: string;
  iconName: NotificationIconName;
  iconColor: string;
  iconBg: string;
  targetScreen?: string;
  hasActions?: boolean;
}

interface NotificationCenterContextValue {
  notifications: ActivityNotificationItem[];
  unreadCount: number;
  isLoaded: boolean;
  addNotification: (input: AddNotificationInput) => void;
  syncIngredientAlerts: (ingredients: Ingredient[]) => void;
  markAsRead: (id: string) => void;
  markAllAsRead: () => void;
  clearNotifications: () => void;
}

const DEFAULT_WELCOME_NOTIFICATION: ActivityNotificationItem = {
  id: 'welcome-freshg',
  dedupeKey: 'welcome-freshg',
  title: 'Selamat Datang di FreshG! 🌿',
  subtitle: 'Semua aktivitas Anda (stok kulkas, belanja, scan barcode & push notifikasi) akan tercatat secara realtime di sini.',
  createdAt: Date.now(),
  iconName: 'sprout',
  iconColor: '#064e3b',
  iconBg: '#dcfce7',
  unread: true,
  hasActions: true,
};

const NotificationCenterContext = createContext<NotificationCenterContextValue | null>(null);

export function NotificationCenterProvider({ children }: { children: React.ReactNode }) {
  const [notifications, setNotifications] = useState<ActivityNotificationItem[]>([]);
  const [isLoaded, setIsLoaded] = useState(false);
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;

    const loadNotifications = async () => {
      try {
        const raw = await AsyncStorage.getItem(NOTIF_STORAGE_KEY);
        if (!isMountedRef.current) return;

        if (raw) {
          const parsed = JSON.parse(raw) as ActivityNotificationItem[];
          if (Array.isArray(parsed) && parsed.length > 0) {
            setNotifications(parsed);
          } else {
            setNotifications([DEFAULT_WELCOME_NOTIFICATION]);
          }
        } else {
          setNotifications([DEFAULT_WELCOME_NOTIFICATION]);
        }
      } catch (err) {
        console.warn('[NotificationCenter] Gagal memuat riwayat notifikasi:', err);
        if (isMountedRef.current) {
          setNotifications([DEFAULT_WELCOME_NOTIFICATION]);
        }
      } finally {
        if (isMountedRef.current) {
          setIsLoaded(true);
        }
      }
    };

    void loadNotifications();

    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const persistNotifications = useCallback((items: ActivityNotificationItem[]) => {
    void AsyncStorage.setItem(NOTIF_STORAGE_KEY, JSON.stringify(items)).catch(err => {
      console.warn('[NotificationCenter] Gagal menyimpan notifikasi:', err);
    });
  }, []);

  const addNotification = useCallback(
    (input: AddNotificationInput) => {
      setNotifications(prev => {
        if (input.dedupeKey && prev.some(item => item.dedupeKey === input.dedupeKey)) {
          return prev;
        }

        const newItem: ActivityNotificationItem = {
          id: input.id ?? `notif-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          dedupeKey: input.dedupeKey,
          title: input.title,
          subtitle: input.subtitle,
          createdAt: Date.now(),
          iconName: input.iconName,
          iconColor: input.iconColor,
          iconBg: input.iconBg,
          unread: true,
          targetScreen: input.targetScreen,
          hasActions: input.hasActions,
        };

        const next = [newItem, ...prev].slice(0, 60);
        persistNotifications(next);
        return next;
      });
    },
    [persistNotifications]
  );

  const syncIngredientAlerts = useCallback(
    (ingredients: Ingredient[]) => {
      const todayKey = new Date().toISOString().slice(0, 10);
      const urgentItems = ingredients.filter(
        item => item.status === 'active' && getDaysUntilExpiry(item.expiryDate) <= 2
      );

      if (urgentItems.length === 0) return;

      setNotifications(prev => {
        const existingKeys = new Set(prev.map(n => n.dedupeKey).filter(Boolean));
        const additions: ActivityNotificationItem[] = [];

        for (const ing of urgentItems) {
          const daysLeft = getDaysUntilExpiry(ing.expiryDate);
          const dedupeKey = `expiry-${ing.id}-${todayKey}`;
          if (existingKeys.has(dedupeKey)) continue;

          const dayText =
            daysLeft < 0
              ? 'sudah melewati batas kedaluwarsa'
              : daysLeft === 0
                ? 'kedaluwarsa hari ini'
                : `tersisa ${daysLeft} hari lagi`;

          additions.push({
            id: `expiry-${ing.id}-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
            dedupeKey,
            title: `${ing.name} Mendekati Kedaluwarsa`,
            subtitle: `Bahan di ${ing.storageLocation} ${dayText}. Segera olah agar tidak terbuang.`,
            createdAt: Date.now(),
            iconName: 'clock-alert-outline',
            iconColor: '#ef4444',
            iconBg: '#fee2e2',
            unread: true,
            targetScreen: '/stok',
          });
        }

        if (additions.length === 0) return prev;
        const next = [...additions, ...prev].slice(0, 60);
        persistNotifications(next);
        return next;
      });
    },
    [persistNotifications]
  );

  const markAsRead = useCallback(
    (id: string) => {
      setNotifications(prev => {
        let changed = false;
        const next = prev.map(item => {
          if (item.id === id && item.unread) {
            changed = true;
            return { ...item, unread: false };
          }
          return item;
        });
        if (!changed) return prev;
        persistNotifications(next);
        return next;
      });
    },
    [persistNotifications]
  );

  const markAllAsRead = useCallback(() => {
    setNotifications(prev => {
      if (!prev.some(item => item.unread)) return prev;
      const next = prev.map(item => ({ ...item, unread: false }));
      persistNotifications(next);
      return next;
    });
  }, [persistNotifications]);

  const clearNotifications = useCallback(() => {
    const resetList: ActivityNotificationItem[] = [
      {
        ...DEFAULT_WELCOME_NOTIFICATION,
        id: `welcome-${Date.now()}`,
        createdAt: Date.now(),
        unread: false,
      },
    ];
    setNotifications(resetList);
    persistNotifications(resetList);
  }, [persistNotifications]);

  const unreadCount = useMemo(
    () => notifications.filter(item => item.unread).length,
    [notifications]
  );

  const value = useMemo(
    () => ({
      notifications,
      unreadCount,
      isLoaded,
      addNotification,
      syncIngredientAlerts,
      markAsRead,
      markAllAsRead,
      clearNotifications,
    }),
    [
      notifications,
      unreadCount,
      isLoaded,
      addNotification,
      syncIngredientAlerts,
      markAsRead,
      markAllAsRead,
      clearNotifications,
    ]
  );

  return (
    <NotificationCenterContext.Provider value={value}>
      {children}
    </NotificationCenterContext.Provider>
  );
}

export function useNotificationCenter() {
  const ctx = useContext(NotificationCenterContext);
  if (!ctx) {
    throw new Error('useNotificationCenter must be used inside NotificationCenterProvider');
  }
  return ctx;
}
