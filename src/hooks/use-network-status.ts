import { useState, useEffect, useCallback } from 'react';
import { Platform } from 'react-native';
import * as Network from 'expo-network';
import { useAppState } from './use-app-state';

let simulatedOffline = false;
const listeners = new Set<(isOffline: boolean) => void>();

export function setSimulatedOffline(value: boolean) {
  simulatedOffline = value;
  listeners.forEach(fn => fn(value));
}

export function getSimulatedOffline() {
  return simulatedOffline;
}

export function useNetworkStatus() {
  const [isOnline, setIsOnline] = useState<boolean>(!simulatedOffline);
  const [isChecking, setIsChecking] = useState<boolean>(false);

  const checkConnection = useCallback(async (): Promise<boolean> => {
    if (simulatedOffline) {
      setIsOnline(false);
      return false;
    }

    setIsChecking(true);
    try {
      if (Platform.OS === 'web') {
        const online = typeof navigator !== 'undefined' ? navigator.onLine : true;
        setIsOnline(online);
        return online;
      }

      const state = await Network.getNetworkStateAsync();
      const connected = Boolean(state.isConnected && (state.isInternetReachable ?? true));
      setIsOnline(connected);
      return connected;
    } catch (e) {
      console.warn('[NetworkStatus] Gagal memeriksa status jaringan:', e);
      setIsOnline(true);
      return true;
    } finally {
      setIsChecking(false);
    }
  }, []);

  useEffect(() => {
    let isMounted = true;

    const initialCheck = async () => {
      if (simulatedOffline) {
        if (isMounted) setIsOnline(false);
        return;
      }
      try {
        if (Platform.OS === 'web') {
          const online = typeof navigator !== 'undefined' ? navigator.onLine : true;
          if (isMounted) setIsOnline(online);
          return;
        }

        const state = await Network.getNetworkStateAsync();
        const connected = Boolean(state.isConnected && (state.isInternetReachable ?? true));
        if (isMounted) setIsOnline(connected);
      } catch {
        if (isMounted) setIsOnline(true);
      }
    };

    void initialCheck();

    const simListener = (isOff: boolean) => {
      if (isMounted) setIsOnline(!isOff);
    };
    listeners.add(simListener);

    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      const handleOnline = () => {
        if (isMounted && !simulatedOffline) setIsOnline(true);
      };
      const handleOffline = () => {
        if (isMounted) setIsOnline(false);
      };

      window.addEventListener('online', handleOnline);
      window.addEventListener('offline', handleOffline);

      return () => {
        isMounted = false;
        listeners.delete(simListener);
        window.removeEventListener('online', handleOnline);
        window.removeEventListener('offline', handleOffline);
      };
    }

    return () => {
      isMounted = false;
      listeners.delete(simListener);
    };
  }, []);

  useAppState({
    onForeground: () => {
      void checkConnection();
    },
  });

  return {
    isOnline,
    isOffline: !isOnline,
    isChecking,
    checkConnection,
    simulatedOffline,
    setSimulatedOffline,
  };
}
