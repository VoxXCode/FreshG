import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useAuth } from '@/hooks/use-auth';
import { ApiError } from '@/types/api-error';
import { getSimulatedOffline } from '@/hooks/use-network-status';
import { getSimulatedError } from '@/data/services/api';
import { isSupabaseConfigured } from '@/lib/supabase';
import { supabaseService } from '@/data/services/supabase-service';
import { ingredientsStorage } from '@/utils/ingredients-storage';
import type {
  Category,
  Ingredient,
  IngredientStatus,
  StorageLocation,
} from '@/types/ingredient';

export interface CreateIngredientInput {
  name: string;
  category: Category;
  storageLocation?: StorageLocation;
  shelfLifeDays?: number;
  quantity?: string;
  price?: number;
  note?: string;
}

export interface IngredientsContextValue {
  data: Ingredient[];
  loading: boolean;
  isRetrying: boolean;
  error: ApiError | Error | null;
  refetch: () => Promise<void>;
  addIngredient: (input: CreateIngredientInput) => Promise<Ingredient>;
  updateIngredient: (
    id: string,
    updates: Partial<{
      name: string;
      quantity: string | undefined;
      price: number | null;
      storageLocation: StorageLocation;
      category: Category;
    }>
  ) => Promise<void>;
  updateIngredientStatus: (id: string, status: IngredientStatus) => Promise<void>;
}

function mergeCachedPrices(remote: Ingredient[], localCache: Ingredient[]): Ingredient[] {
  const localPriceMap = new Map<string, number>();
  for (const item of localCache) {
    if (typeof item.price === 'number' && Number.isFinite(item.price) && item.price >= 0) {
      localPriceMap.set(item.id, item.price);
    }
  }
  return remote.map((item) => {
    if (item.price !== undefined) return item;
    const cachedPrice = localPriceMap.get(item.id);
    return cachedPrice !== undefined ? { ...item, price: cachedPrice } : item;
  });
}

const IngredientsContext = createContext<IngredientsContextValue | null>(null);

export function IngredientsProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const userId = user?.id ?? null;

  const [data, setData] = useState<Ingredient[]>(() => ingredientsStorage.loadInitialSync(userId));
  const [loading, setLoading] = useState<boolean>(Boolean(userId));
  const [isRetrying, setIsRetrying] = useState<boolean>(false);
  const [error, setError] = useState<ApiError | Error | null>(null);

  const dataRef = useRef<Ingredient[]>(data);
  const userIdRef = useRef<string | null>(userId);

  useEffect(() => {
    userIdRef.current = userId;
  }, [userId]);

  useEffect(() => {
    let isMounted = true;

    const loadUserIngredients = async () => {
      if (!userId) {
        dataRef.current = [];
        setData([]);
        setError(null);
        setLoading(false);
        return;
      }

      setLoading(true);
      setError(null);

      const cached = await ingredientsStorage.load(userId);
      if (!isMounted) return;
      if (cached.length > 0) {
        dataRef.current = cached;
        setData(cached);
      }

      if (isSupabaseConfigured) {
        try {
          const remote = await supabaseService.listIngredients(userId);
          if (!isMounted) return;
          const merged = mergeCachedPrices(remote, cached);
          dataRef.current = merged;
          setData(merged);
          await ingredientsStorage.save(userId, merged);
        } catch (err) {
          console.warn('[Ingredients] Gagal memuat dari Supabase, menggunakan cache lokal:', err);
          if (isMounted && cached.length === 0) {
            setError(err instanceof Error ? err : new Error(String(err)));
          }
        }
      } else {
        dataRef.current = cached;
        setData(cached);
      }

      if (isMounted) {
        setLoading(false);
      }
    };

    void loadUserIngredients();

    return () => {
      isMounted = false;
    };
  }, [userId]);

  const refetch = useCallback(async () => {
    setIsRetrying(true);
    setError(null);

    try {
      if (getSimulatedOffline()) {
        throw new ApiError(
          'OFFLINE',
          'Tidak ada koneksi internet.',
          undefined,
          'Tidak ada koneksi internet. Periksa koneksi Anda dan coba lagi.'
        );
      }

      const simErr = getSimulatedError();
      if (simErr === '500') {
        throw new ApiError(
          'SERVER_ERROR',
          'HTTP 500 Internal Server Error',
          500,
          'Terjadi kesalahan pada server (500 Internal Server Error). Silakan coba lagi.'
        );
      }
      if (simErr === '404') {
        throw new ApiError(
          'CLIENT_ERROR',
          'HTTP 404 Not Found',
          404,
          'Data yang dicari tidak ditemukan (404 Not Found).'
        );
      }

      const currentUserId = userIdRef.current;
      if (isSupabaseConfigured && currentUserId) {
        const cached = await ingredientsStorage.load(currentUserId);
        const remote = await supabaseService.listIngredients(currentUserId);
        const merged = mergeCachedPrices(remote, cached);
        dataRef.current = merged;
        setData(merged);
        await ingredientsStorage.save(currentUserId, merged);
      } else {
        const items = await ingredientsStorage.load(currentUserId);
        dataRef.current = items;
        setData(items);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err : new Error(String(err)));
    } finally {
      setIsRetrying(false);
      setLoading(false);
    }
  }, []);

  const addIngredient = useCallback(async (input: CreateIngredientInput): Promise<Ingredient> => {
    const now = new Date();
    const totalDays = Math.max(1, input.shelfLifeDays ?? 7);
    const expiryDate = new Date(now.getTime() + totalDays * 24 * 60 * 60 * 1000);
    const storageLocation = input.storageLocation ?? 'Kulkas';
    const currentUserId = userIdRef.current;

    if (isSupabaseConfigured && currentUserId) {
      const created = await supabaseService.createIngredient(currentUserId, {
        name: input.name.trim(),
        category: input.category,
        storageLocation,
        addedDate: now,
        expiryDate,
        totalDays,
        status: 'active',
        quantity: input.quantity?.trim() || undefined,
        price:
          typeof input.price === 'number' && Number.isFinite(input.price) && input.price >= 0
            ? input.price
            : undefined,
        note: input.note?.trim() || undefined,
      });

      const next = [created, ...dataRef.current];
      dataRef.current = next;
      setData(next);
      await ingredientsStorage.save(currentUserId, next);
      return created;
    }

    const newIngredient: Ingredient = {
      id: `ing-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: input.name.trim(),
      category: input.category,
      storageLocation,
      addedDate: now,
      expiryDate,
      totalDays,
      status: 'active',
      quantity: input.quantity?.trim() || undefined,
      price:
        typeof input.price === 'number' && Number.isFinite(input.price) && input.price >= 0
          ? input.price
          : undefined,
      note: input.note?.trim() || undefined,
    };

    const next = [newIngredient, ...dataRef.current];
    dataRef.current = next;
    setData(next);
    await ingredientsStorage.save(currentUserId, next);
    return newIngredient;
  }, []);

  const updateIngredient = useCallback(
    async (
      id: string,
      updates: Partial<{
        name: string;
        quantity: string | undefined;
        price: number | null;
        storageLocation: StorageLocation;
        category: Category;
      }>
    ) => {
      const currentUserId = userIdRef.current;
      const previous = dataRef.current;
      const normalizedPrice =
        updates.price === null
          ? undefined
          : typeof updates.price === 'number' && Number.isFinite(updates.price) && updates.price >= 0
            ? updates.price
            : undefined;
      const next = previous.map((item) =>
        item.id === id
          ? {
              ...item,
              ...(updates.name !== undefined ? { name: updates.name } : {}),
              ...(updates.quantity !== undefined ? { quantity: updates.quantity } : {}),
              ...(updates.price !== undefined ? { price: normalizedPrice } : {}),
              ...(updates.storageLocation !== undefined
                ? { storageLocation: updates.storageLocation }
                : {}),
              ...(updates.category !== undefined ? { category: updates.category } : {}),
            }
          : item
      );
      dataRef.current = next;
      setData(next);

      if (isSupabaseConfigured && currentUserId) {
        try {
          const updated = await supabaseService.updateIngredient(currentUserId, id, updates);
          const synced = dataRef.current.map((item) => (item.id === id ? updated : item));
          dataRef.current = synced;
          setData(synced);
          await ingredientsStorage.save(currentUserId, synced);
          return;
        } catch (err) {
          dataRef.current = previous;
          setData(previous);
          throw err;
        }
      }

      await ingredientsStorage.save(currentUserId, next);
    },
    []
  );

  const updateIngredientStatus = useCallback(async (id: string, status: IngredientStatus) => {
    const currentUserId = userIdRef.current;
    const previous = dataRef.current;
    const next = previous.map((item) => (item.id === id ? { ...item, status } : item));
    dataRef.current = next;
    setData(next);

    if (isSupabaseConfigured && currentUserId) {
      try {
        const updated = await supabaseService.updateIngredient(currentUserId, id, { status });
        const synced = dataRef.current.map((item) => (item.id === id ? updated : item));
        dataRef.current = synced;
        setData(synced);
        await ingredientsStorage.save(currentUserId, synced);
        return;
      } catch (err) {
        dataRef.current = previous;
        setData(previous);
        throw err;
      }
    }

    await ingredientsStorage.save(currentUserId, next);
  }, []);

  const value = useMemo<IngredientsContextValue>(
    () => ({
      data,
      loading,
      isRetrying,
      error,
      refetch,
      addIngredient,
      updateIngredient,
      updateIngredientStatus,
    }),
    [
      data,
      loading,
      isRetrying,
      error,
      refetch,
      addIngredient,
      updateIngredient,
      updateIngredientStatus,
    ]
  );

  return <IngredientsContext.Provider value={value}>{children}</IngredientsContext.Provider>;
}

export function useIngredientsContext(): IngredientsContextValue {
  const context = useContext(IngredientsContext);
  if (!context) {
    throw new Error('useIngredients must be used within an IngredientsProvider');
  }
  return context;
}
