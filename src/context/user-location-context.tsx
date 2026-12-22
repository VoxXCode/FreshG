import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { LocationCoordinates } from '@/types/location';

const USER_LOCATION_STORAGE_KEY = 'freshg_user_selected_location_v1';

interface StoredUserLocation {
  label: string | null;
  coords: LocationCoordinates | null;
}

interface UserLocationContextValue {
  locationLabel: string | null;
  locationCoords: LocationCoordinates | null;
  setSelectedLocation: (label: string, coords?: LocationCoordinates | null) => void;
  clearSelectedLocation: () => void;
}

const UserLocationContext = createContext<UserLocationContextValue | null>(null);

export function UserLocationProvider({ children }: { children: React.ReactNode }) {
  const [locationLabel, setLocationLabel] = useState<string | null>(null);
  const [locationCoords, setLocationCoords] = useState<LocationCoordinates | null>(null);
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    const loadSaved = async () => {
      try {
        const raw = await AsyncStorage.getItem(USER_LOCATION_STORAGE_KEY);
        if (!isMountedRef.current || !raw) return;
        const parsed = JSON.parse(raw) as StoredUserLocation;
        if (parsed && typeof parsed.label === 'string' && parsed.label.trim()) {
          setLocationLabel(parsed.label.trim());
          setLocationCoords(parsed.coords ?? null);
        }
      } catch (err) {
        console.warn('[UserLocation] Gagal memuat lokasi tersimpan:', err);
      }
    };

    void loadSaved();
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const setSelectedLocation = useCallback(
    (label: string, coords: LocationCoordinates | null = null) => {
      const cleaned = label.trim();
      if (!cleaned) return;
      setLocationLabel(cleaned);
      setLocationCoords(coords);
      const payload: StoredUserLocation = { label: cleaned, coords };
      void AsyncStorage.setItem(USER_LOCATION_STORAGE_KEY, JSON.stringify(payload)).catch((err) => {
        console.warn('[UserLocation] Gagal menyimpan lokasi:', err);
      });
    },
    []
  );

  const clearSelectedLocation = useCallback(() => {
    setLocationLabel(null);
    setLocationCoords(null);
    void AsyncStorage.removeItem(USER_LOCATION_STORAGE_KEY).catch(() => {});
  }, []);

  const value = useMemo(
    () => ({
      locationLabel,
      locationCoords,
      setSelectedLocation,
      clearSelectedLocation,
    }),
    [locationLabel, locationCoords, setSelectedLocation, clearSelectedLocation]
  );

  return (
    <UserLocationContext.Provider value={value}>
      {children}
    </UserLocationContext.Provider>
  );
}

export function useUserLocation() {
  const ctx = useContext(UserLocationContext);
  if (!ctx) {
    throw new Error('useUserLocation must be used inside UserLocationProvider');
  }
  return ctx;
}
