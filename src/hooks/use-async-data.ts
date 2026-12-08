import { useEffect, useState, useCallback, useRef } from 'react';
import type { ApiError } from '@/types/api-error';

export interface AsyncState<T> {
  data: T | null;
  loading: boolean;
  isRetrying: boolean;
  error: ApiError | Error | null;
  refetch: () => Promise<void>;
}

export function useAsyncData<T>(fetcher: () => Promise<T>): AsyncState<T> {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [isRetrying, setIsRetrying] = useState<boolean>(false);
  const [error, setError] = useState<ApiError | Error | null>(null);
  const isMountedRef = useRef<boolean>(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const execute = useCallback(async (isRetry = false) => {
    if (isRetry && isMountedRef.current) {
      setIsRetrying(true);
    }
    if (isMountedRef.current) {
      setLoading(true);
      setError(null);
    }

    try {
      const result = await fetcher();
      if (isMountedRef.current) {
        setData(result);
        setError(null);
      }
    } catch (e: unknown) {
      if (isMountedRef.current) {
        const errObj = e instanceof Error ? e : new Error(String(e));
        setError(errObj);
        setData(null);
      }
    } finally {
      if (isMountedRef.current) {
        setLoading(false);
        setIsRetrying(false);
      }
    }
  }, [fetcher]);

  useEffect(() => {
    let cancelled = false;

    const initialLoad = async () => {
      try {
        const result = await fetcher();
        if (!cancelled) {
          setData(result);
          setError(null);
        }
      } catch (e: unknown) {
        if (!cancelled) {
          setError(e instanceof Error ? e : new Error(String(e)));
          setData(null);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    void initialLoad();

    return () => {
      cancelled = true;
    };
  }, [fetcher]);

  const refetch = useCallback(async () => {
    await execute(true);
  }, [execute]);

  return {
    data,
    loading,
    isRetrying,
    error,
    refetch,
  };
}
