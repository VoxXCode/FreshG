import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

export type LocationPermissionChoice = 'undecided' | 'granted' | 'later' | 'denied';

const STORAGE_KEY = 'freshg_location_permission_choice_v1';

function isValidChoice(value: string | null): value is LocationPermissionChoice {
  return value === 'undecided' || value === 'granted' || value === 'later' || value === 'denied';
}

export const locationPermissionStorage = {
  loadInitialSync(): LocationPermissionChoice {
    if (Platform.OS === 'web' && typeof window !== 'undefined' && window.localStorage) {
      try {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        if (isValidChoice(raw)) {
          return raw;
        }
      } catch {
        return 'undecided';
      }
    }
    return 'undecided';
  },

  async load(): Promise<LocationPermissionChoice> {
    try {
      const raw = await AsyncStorage.getItem(STORAGE_KEY);
      if (isValidChoice(raw)) {
        return raw;
      }
    } catch {
      // Fallback to web localStorage below
    }

    if (Platform.OS === 'web' && typeof window !== 'undefined' && window.localStorage) {
      try {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        if (isValidChoice(raw)) {
          return raw;
        }
      } catch {
        return 'undecided';
      }
    }

    return 'undecided';
  },

  async save(choice: LocationPermissionChoice): Promise<void> {
    if (Platform.OS === 'web' && typeof window !== 'undefined' && window.localStorage) {
      try {
        window.localStorage.setItem(STORAGE_KEY, choice);
      } catch {
        // Ignore storage errors
      }
    }

    try {
      await AsyncStorage.setItem(STORAGE_KEY, choice);
    } catch {
      // Ignore AsyncStorage write errors
    }
  },
};
