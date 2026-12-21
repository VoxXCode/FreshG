import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Device from 'expo-device';

const SECURITY_STORAGE_KEY = 'freshg_security_state_v1';

export interface SecuritySettings {
  biometricOrPinEnabled: boolean;
  newDeviceLoginAlert: boolean;
}

export interface ActiveDeviceSession {
  id: string;
  deviceName: string;
  location: string;
  lastActive: string;
  isCurrent: boolean;
  deviceType: 'phone' | 'tablet' | 'desktop';
}

export interface PersistedSecurityState {
  settings: SecuritySettings;
  devices: ActiveDeviceSession[];
  mockPassword: string;
  securityPin: string;
  quickLoginEmail: string;
}

function getCurrentDeviceName(): string {
  if (Platform.OS === 'web') {
    return 'Web Browser (Perangkat Ini)';
  }
  return Device.modelName || Device.deviceName || `${Platform.OS.toUpperCase()} Device`;
}

export function createDefaultDevices(): ActiveDeviceSession[] {
  return [
    {
      id: 'device-current',
      deviceName: getCurrentDeviceName(),
      location: 'Malang, Indonesia',
      lastActive: 'Aktif sekarang',
      isCurrent: true,
      deviceType: Platform.OS === 'web' ? 'desktop' : 'phone',
    },
    {
      id: 'device-mobile-2',
      deviceName: 'Samsung Galaxy S23',
      location: 'Surabaya, Indonesia',
      lastActive: '2 jam yang lalu',
      isCurrent: false,
      deviceType: 'phone',
    },
    {
      id: 'device-tablet-3',
      deviceName: 'iPad Air (5th Gen)',
      location: 'Malang, Indonesia',
      lastActive: 'Kemarin, 20:15',
      isCurrent: false,
      deviceType: 'tablet',
    },
  ];
}

export const DEFAULT_SECURITY_SETTINGS: SecuritySettings = {
  biometricOrPinEnabled: false,
  newDeviceLoginAlert: true,
};

export function createDefaultSecurityState(): PersistedSecurityState {
  return {
    settings: { ...DEFAULT_SECURITY_SETTINGS },
    devices: createDefaultDevices(),
    mockPassword: 'password123',
    securityPin: '123456',
    quickLoginEmail: 'sari.rahmawati@email.com',
  };
}

function mergeSecurityState(raw: Partial<PersistedSecurityState> | null | undefined): PersistedSecurityState {
  const defaults = createDefaultSecurityState();
  if (!raw || typeof raw !== 'object') {
    return defaults;
  }

  return {
    settings: {
      biometricOrPinEnabled:
        typeof raw.settings?.biometricOrPinEnabled === 'boolean'
          ? raw.settings.biometricOrPinEnabled
          : defaults.settings.biometricOrPinEnabled,
      newDeviceLoginAlert:
        typeof raw.settings?.newDeviceLoginAlert === 'boolean'
          ? raw.settings.newDeviceLoginAlert
          : defaults.settings.newDeviceLoginAlert,
    },
    devices: Array.isArray(raw.devices) ? raw.devices : defaults.devices,
    mockPassword:
      typeof raw.mockPassword === 'string' && raw.mockPassword.length > 0
        ? raw.mockPassword
        : defaults.mockPassword,
    securityPin:
      typeof raw.securityPin === 'string' && raw.securityPin.length === 6
        ? raw.securityPin
        : defaults.securityPin,
    quickLoginEmail:
      typeof raw.quickLoginEmail === 'string' && raw.quickLoginEmail.includes('@')
        ? raw.quickLoginEmail
        : defaults.quickLoginEmail,
  };
}

export const securityStorage = {
  loadInitialSync(): PersistedSecurityState {
    if (Platform.OS === 'web' && typeof window !== 'undefined' && window.localStorage) {
      try {
        const raw = window.localStorage.getItem(SECURITY_STORAGE_KEY);
        if (raw) {
          return mergeSecurityState(JSON.parse(raw) as Partial<PersistedSecurityState>);
        }
      } catch {
        // Ignore web storage restrictions
      }
    }
    return createDefaultSecurityState();
  },

  async load(): Promise<PersistedSecurityState> {
    try {
      const raw = await AsyncStorage.getItem(SECURITY_STORAGE_KEY);
      if (!raw) {
        return createDefaultSecurityState();
      }
      return mergeSecurityState(JSON.parse(raw) as Partial<PersistedSecurityState>);
    } catch (error) {
      console.warn('[SecurityStorage] Gagal memuat pengaturan keamanan:', error);
      return createDefaultSecurityState();
    }
  },

  async save(state: PersistedSecurityState): Promise<void> {
    try {
      const serialized = JSON.stringify(state);
      if (Platform.OS === 'web' && typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(SECURITY_STORAGE_KEY, serialized);
      }
      await AsyncStorage.setItem(SECURITY_STORAGE_KEY, serialized);
    } catch (error) {
      console.warn('[SecurityStorage] Gagal menyimpan pengaturan keamanan:', error);
    }
  },

  async clear(): Promise<void> {
    try {
      if (Platform.OS === 'web' && typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.removeItem(SECURITY_STORAGE_KEY);
      }
      await AsyncStorage.removeItem(SECURITY_STORAGE_KEY);
    } catch (error) {
      console.warn('[SecurityStorage] Gagal menghapus data keamanan:', error);
    }
  },
};
