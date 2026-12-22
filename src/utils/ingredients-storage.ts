import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  CATEGORIES,
  STORAGE_LOCATIONS,
  type Category,
  type Ingredient,
  type IngredientStatus,
  type StorageLocation,
} from '@/types/ingredient';

const INGREDIENTS_KEY_PREFIX = 'freshg_ingredients_v1_';

interface StoredIngredientRecord {
  id: string;
  name: string;
  category: Category;
  storageLocation: StorageLocation;
  addedDate: string;
  expiryDate: string;
  totalDays: number;
  status: IngredientStatus;
  quantity?: string;
  price?: number;
  note?: string;
}

function getStorageKey(userId: string): string {
  return `${INGREDIENTS_KEY_PREFIX}${userId}`;
}

function serializeIngredients(items: Ingredient[]): string {
  const records: StoredIngredientRecord[] = items.map((item) => ({
    id: item.id,
    name: item.name,
    category: item.category,
    storageLocation: item.storageLocation,
    addedDate: item.addedDate.toISOString(),
    expiryDate: item.expiryDate.toISOString(),
    totalDays: item.totalDays,
    status: item.status,
    quantity: item.quantity,
    price: item.price,
    note: item.note,
  }));
  return JSON.stringify(records);
}

function parseIngredients(raw: string | null): Ingredient[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];

    return parsed
      .filter((item): item is StoredIngredientRecord => Boolean(item && typeof item === 'object' && item.id && item.name))
      .map((item) => {
        const added = new Date(item.addedDate);
        const expiry = new Date(item.expiryDate);
        const validCategory: Category = CATEGORIES.includes(item.category)
          ? item.category
          : 'Sayuran';
        const validLocation: StorageLocation = STORAGE_LOCATIONS.includes(item.storageLocation)
          ? item.storageLocation
          : 'Kulkas';
        const validStatus: IngredientStatus =
          item.status === 'active' || item.status === 'used' || item.status === 'discarded'
            ? item.status
            : 'active';

        return {
          id: String(item.id),
          name: String(item.name),
          category: validCategory,
          storageLocation: validLocation,
          addedDate: Number.isNaN(added.getTime()) ? new Date() : added,
          expiryDate: Number.isNaN(expiry.getTime()) ? new Date() : expiry,
          totalDays: typeof item.totalDays === 'number' && item.totalDays > 0 ? item.totalDays : 7,
          status: validStatus,
          quantity: typeof item.quantity === 'string' && item.quantity.trim() ? item.quantity : undefined,
          price:
            typeof item.price === 'number' && Number.isFinite(item.price) && item.price >= 0
              ? item.price
              : undefined,
          note: typeof item.note === 'string' && item.note.trim() ? item.note : undefined,
        };
      });
  } catch {
    return [];
  }
}

export const ingredientsStorage = {
  loadInitialSync(userId: string | null | undefined): Ingredient[] {
    if (!userId) return [];
    if (Platform.OS === 'web' && typeof window !== 'undefined' && window.localStorage) {
      try {
        return parseIngredients(window.localStorage.getItem(getStorageKey(userId)));
      } catch {
        return [];
      }
    }
    return [];
  },

  async load(userId: string | null | undefined): Promise<Ingredient[]> {
    if (!userId) return [];
    try {
      const raw = await AsyncStorage.getItem(getStorageKey(userId));
      return parseIngredients(raw);
    } catch (error) {
      console.warn('[IngredientsStorage] Gagal memuat stok bahan:', error);
      return [];
    }
  },

  async save(userId: string | null | undefined, items: Ingredient[]): Promise<void> {
    if (!userId) return;
    try {
      const key = getStorageKey(userId);
      const serialized = serializeIngredients(items);
      if (Platform.OS === 'web' && typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(key, serialized);
      }
      await AsyncStorage.setItem(key, serialized);
    } catch (error) {
      console.warn('[IngredientsStorage] Gagal menyimpan stok bahan:', error);
    }
  },
};
