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
    updates: Partial<Pick<Ingredient, 'name' | 'quantity' | 'storageLocation' | 'category'>>
  ) => Promise<void>;
  updateIngredientStatus: (id: string, status: IngredientStatus) => Promise<void>;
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
      const items = await ingredientsStorage.load(userId);
      if (!isMounted) return;
      dataRef.current = items;
      setData(items);
      setLoading(false);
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

      const items = await ingredientsStorage.load(userIdRef.current);
      dataRef.current = items;
      setData(items);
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

    const newIngredient: Ingredient = {
      id: `ing-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: input.name.trim(),
      category: input.category,
      storageLocation: input.storageLocation ?? 'Kulkas',
      addedDate: now,
      expiryDate,
      totalDays,
      status: 'active',
      quantity: input.quantity?.trim() || undefined,
      note: input.note?.trim() || undefined,
    };

    const next = [newIngredient, ...dataRef.current];
    dataRef.current = next;
    setData(next);
    await ingredientsStorage.save(userIdRef.current, next);
    return newIngredient;
  }, []);

  const updateIngredient = useCallback(
    async (
      id: string,
      updates: Partial<Pick<Ingredient, 'name' | 'quantity' | 'storageLocation' | 'category'>>
    ) => {
      const next = dataRef.current.map((item) =>
        item.id === id ? { ...item, ...updates } : item
      );
      dataRef.current = next;
      setData(next);
      await ingredientsStorage.save(userIdRef.current, next);
    },
    []
  );

  const updateIngredientStatus = useCallback(async (id: string, status: IngredientStatus) => {
    const next = dataRef.current.map((item) =>
      item.id === id ? { ...item, status } : item
    );
    dataRef.current = next;
    setData(next);
    await ingredientsStorage.save(userIdRef.current, next);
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
