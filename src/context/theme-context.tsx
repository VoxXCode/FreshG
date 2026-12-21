import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

export type ThemeMode = 'light' | 'dark';

const THEME_STORAGE_KEY = 'freshg_theme_mode_v1';

export interface AppThemeColors {
  mode: ThemeMode;
  statusBarStyle: 'dark-content' | 'light-content';
  background: string;
  surface: string;
  surfaceAlt: string;
  surfaceMuted: string;
  textPrimary: string;
  textHeading: string;
  textBrand: string;
  textSecondary: string;
  textMuted: string;
  textSubtle: string;
  border: string;
  borderLight: string;
  borderInput: string;
  primary: string;
  primaryDark: string;
  primaryLight: string;
  primarySoftBg: string;
  primarySoftBorder: string;
  accentYellow: string;
  accentRed: string;
  tagYellowBg: string;
  tagYellowText: string;
  tagGreenBg: string;
  tagGreenText: string;
  tagRedBg: string;
  tagRedText: string;
  chipActiveBg: string;
  chipActiveText: string;
  tabBarBg: string;
  tabBarBorder: string;
  tabInactive: string;
  tabActive: string;
  fabRing: string;
  modalBackdrop: string;
  error: string;
  errorBg: string;
}

export const LIGHT_THEME_COLORS: AppThemeColors = {
  mode: 'light',
  statusBarStyle: 'dark-content',
  background: '#f8fafc',
  surface: '#ffffff',
  surfaceAlt: '#f1f5f9',
  surfaceMuted: '#f8fafc',
  textPrimary: '#0f172a',
  textHeading: '#1e293b',
  textBrand: '#064e3b',
  textSecondary: '#64748b',
  textMuted: '#94a3b8',
  textSubtle: '#475569',
  border: '#e2e8f0',
  borderLight: '#f1f5f9',
  borderInput: '#cbd5e1',
  primary: '#16a34a',
  primaryDark: '#064e3b',
  primaryLight: '#dcfce7',
  primarySoftBg: '#f0fdf4',
  primarySoftBorder: '#bbf7d0',
  accentYellow: '#eab308',
  accentRed: '#ef4444',
  tagYellowBg: '#fef9c3',
  tagYellowText: '#854d0e',
  tagGreenBg: '#f0fdf4',
  tagGreenText: '#15803d',
  tagRedBg: '#fee2e2',
  tagRedText: '#991b1b',
  chipActiveBg: '#18181b',
  chipActiveText: '#ffffff',
  tabBarBg: '#ffffff',
  tabBarBorder: '#f1f5f9',
  tabInactive: '#94a3b8',
  tabActive: '#16a34a',
  fabRing: '#ffffff',
  modalBackdrop: 'rgba(0,0,0,0.5)',
  error: '#ef4444',
  errorBg: '#fee2e2',
};

export const DARK_THEME_COLORS: AppThemeColors = {
  mode: 'dark',
  statusBarStyle: 'light-content',
  background: '#0b1220',
  surface: '#111827',
  surfaceAlt: '#1e293b',
  surfaceMuted: '#0f172a',
  textPrimary: '#f8fafc',
  textHeading: '#f1f5f9',
  textBrand: '#4ade80',
  textSecondary: '#94a3b8',
  textMuted: '#64748b',
  textSubtle: '#cbd5e1',
  border: '#334155',
  borderLight: '#1e293b',
  borderInput: '#475569',
  primary: '#22c55e',
  primaryDark: '#16a34a',
  primaryLight: '#14532d',
  primarySoftBg: '#052e16',
  primarySoftBorder: '#166534',
  accentYellow: '#facc15',
  accentRed: '#f87171',
  tagYellowBg: '#422006',
  tagYellowText: '#fde047',
  tagGreenBg: '#052e16',
  tagGreenText: '#86efac',
  tagRedBg: '#450a0a',
  tagRedText: '#fca5a5',
  chipActiveBg: '#22c55e',
  chipActiveText: '#052e16',
  tabBarBg: '#111827',
  tabBarBorder: '#1e293b',
  tabInactive: '#64748b',
  tabActive: '#22c55e',
  fabRing: '#111827',
  modalBackdrop: 'rgba(0,0,0,0.72)',
  error: '#f87171',
  errorBg: '#450a0a',
};

export interface ThemeContextValue {
  themeMode: ThemeMode;
  isDark: boolean;
  isHydrated: boolean;
  colors: AppThemeColors;
  setThemeMode: (mode: ThemeMode) => void;
  toggleTheme: () => void;
}

export const ThemeContext = createContext<ThemeContextValue | null>(null);

function getInitialThemeMode(): ThemeMode {
  if (Platform.OS === 'web' && typeof window !== 'undefined' && window.localStorage) {
    try {
      const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
      if (saved === 'dark' || saved === 'light') {
        return saved;
      }
    } catch {
      // Ignore storage access errors on restricted environments
    }
  }
  return 'light';
}

async function readStoredThemeMode(): Promise<ThemeMode | null> {
  try {
    const raw = await AsyncStorage.getItem(THEME_STORAGE_KEY);
    if (raw === 'dark' || raw === 'light') {
      return raw;
    }
    return null;
  } catch (error) {
    console.warn('[ThemeContext] Gagal membaca tema dari AsyncStorage:', error);
    return null;
  }
}

async function writeStoredThemeMode(mode: ThemeMode): Promise<void> {
  try {
    if (Platform.OS === 'web' && typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(THEME_STORAGE_KEY, mode);
    }
    await AsyncStorage.setItem(THEME_STORAGE_KEY, mode);
  } catch (error) {
    console.warn('[ThemeContext] Gagal menyimpan tema ke AsyncStorage:', error);
  }
}

export function AppThemeProvider({ children }: { children: React.ReactNode }) {
  const [themeMode, setThemeModeState] = useState<ThemeMode>(getInitialThemeMode);
  const [isHydrated, setIsHydrated] = useState<boolean>(Platform.OS === 'web');

  useEffect(() => {
    let isMounted = true;

    const hydrateTheme = async () => {
      const stored = await readStoredThemeMode();
      if (!isMounted) return;
      if (stored) {
        setThemeModeState(stored);
      }
      setIsHydrated(true);
    };

    void hydrateTheme();

    return () => {
      isMounted = false;
    };
  }, []);

  const setThemeMode = useCallback((mode: ThemeMode) => {
    setThemeModeState(mode);
    void writeStoredThemeMode(mode);
  }, []);

  const toggleTheme = useCallback(() => {
    setThemeModeState((prev) => {
      const next: ThemeMode = prev === 'dark' ? 'light' : 'dark';
      void writeStoredThemeMode(next);
      return next;
    });
  }, []);

  const value = useMemo<ThemeContextValue>(() => {
    const isDark = themeMode === 'dark';
    return {
      themeMode,
      isDark,
      isHydrated,
      colors: isDark ? DARK_THEME_COLORS : LIGHT_THEME_COLORS,
      setThemeMode,
      toggleTheme,
    };
  }, [themeMode, isHydrated, setThemeMode, toggleTheme]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useAppTheme(): ThemeContextValue {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useAppTheme must be used within an AppThemeProvider');
  }
  return context;
}
