import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

import type { TodoItem } from '@/types/todo';

const STORAGE_PREFIX = 'freshg_todos_v1_';

export function getTodoStorageKey(userId?: string | null): string {
  const normalized = typeof userId === 'string' && userId.trim().length > 0 ? userId.trim() : 'guest';
  return `${STORAGE_PREFIX}${normalized}`;
}

function parseStoredTodos(raw: string | null): TodoItem[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is TodoItem =>
        typeof item === 'object' &&
        item !== null &&
        typeof (item as TodoItem).id === 'number' &&
        (typeof (item as TodoItem).userId === 'number' || typeof (item as TodoItem).userId === 'string') &&
        typeof (item as TodoItem).title === 'string' &&
        typeof (item as TodoItem).completed === 'boolean'
    );
  } catch {
    return [];
  }
}

export const todoStorage = {
  loadInitialSync(userId?: string | null): TodoItem[] {
    if (Platform.OS === 'web' && typeof window !== 'undefined' && window.localStorage) {
      try {
        return parseStoredTodos(window.localStorage.getItem(getTodoStorageKey(userId)));
      } catch {
        return [];
      }
    }
    return [];
  },

  async load(userId?: string | null): Promise<TodoItem[]> {
    const key = getTodoStorageKey(userId);
    try {
      const raw = await AsyncStorage.getItem(key);
      if (raw !== null) {
        return parseStoredTodos(raw);
      }
    } catch {
      // Fallback to localStorage on web below
    }

    if (Platform.OS === 'web' && typeof window !== 'undefined' && window.localStorage) {
      try {
        return parseStoredTodos(window.localStorage.getItem(key));
      } catch {
        return [];
      }
    }

    return [];
  },

  async save(userId?: string | null, items: TodoItem[] = []): Promise<void> {
    const key = getTodoStorageKey(userId);
    const serialized = JSON.stringify(items);

    if (Platform.OS === 'web' && typeof window !== 'undefined' && window.localStorage) {
      try {
        window.localStorage.setItem(key, serialized);
      } catch {
        // Ignore storage quota errors
      }
    }

    try {
      await AsyncStorage.setItem(key, serialized);
    } catch {
      // Ignore AsyncStorage write errors
    }
  },
};
