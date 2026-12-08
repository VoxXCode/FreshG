import { useState, useEffect, useRef, useCallback } from 'react';
import { Vibration, Platform } from 'react-native';
import { Accelerometer } from 'expo-sensors';
import { useAppState } from './use-app-state';

export interface AccelerometerPoint {
  x: number;
  y: number;
  z: number;
  magnitude: number;
  timestamp: number;
}

export interface UseMotionSensorOptions {
  updateInterval?: number;
  shakeThreshold?: number;
  onShake?: () => void;
}

export function useMotionSensor({
  updateInterval = 100,
  shakeThreshold = 1.45,
  onShake,
}: UseMotionSensorOptions = {}) {
  const [data, setData] = useState<{ x: number; y: number; z: number }>({ x: 0, y: 0, z: 0 });
  const [history, setHistory] = useState<AccelerometerPoint[]>([]);
  const [isActive, setIsActive] = useState<boolean>(true);
  const [isShaking, setIsShaking] = useState<boolean>(false);
  const [shakeCount, setShakeCount] = useState<number>(0);
  const [isAvailable, setIsAvailable] = useState<boolean>(true);
  const { isActive: isAppActive } = useAppState();

  const lastShakeTimeRef = useRef<number>(0);
  const onShakeRef = useRef(onShake);
  const shakeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const simTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isMountedRef = useRef<boolean>(true);

  useEffect(() => {
    onShakeRef.current = onShake;
  }, [onShake]);

  const triggerShake = useCallback(() => {
    const now = Date.now();
    if (now - lastShakeTimeRef.current < 800) return;
    lastShakeTimeRef.current = now;

    console.log('[Sensor] Goyang Terdeteksi! Memicu getaran (Vibration.vibrate)...');
    try {
      if (Platform.OS !== 'web') {
        Vibration.vibrate(300);
      }
    } catch {}

    setIsShaking(true);
    setShakeCount(c => c + 1);

    if (onShakeRef.current) {
      onShakeRef.current();
    }

    if (shakeTimerRef.current) {
      clearTimeout(shakeTimerRef.current);
    }
    shakeTimerRef.current = setTimeout(() => {
      if (isMountedRef.current) {
        setIsShaking(false);
      }
      shakeTimerRef.current = null;
    }, 600);
  }, []);

  useEffect(() => {
    let subscription: { remove: () => void } | null = null;
    let isMounted = true;

    const startSensor = async () => {
      try {
        const available = await Accelerometer.isAvailableAsync();
        if (!isMounted) return;
        setIsAvailable(available);

        if (!available) {
          console.log('[Sensor] Accelerometer fisik tidak tersedia (lingkungan Web/Simulator).');
          return;
        }

        Accelerometer.setUpdateInterval(updateInterval);

        subscription = Accelerometer.addListener(accelerometerData => {
          if (!isMounted || !isActive) return;

          const { x, y, z } = accelerometerData;
          const magnitude = Math.sqrt(x * x + y * y + z * z);

setData({ x, y, z });

          setHistory(prev => {
            const nextPoint: AccelerometerPoint = {
              x,
              y,
              z,
              magnitude,
              timestamp: Date.now(),
            };
            const updated = [...prev, nextPoint];
            return updated.length > 12 ? updated.slice(updated.length - 12) : updated;
          });

          if (magnitude > shakeThreshold) {
            triggerShake();
          }
        });
      } catch (err) {
        console.warn('[Sensor] Error menginisialisasi accelerometer:', err);
      }
    };

    if (isActive && isAppActive) {
      void startSensor();
    }

    return () => {
      isMounted = false;
      if (subscription) {
        subscription.remove();
      }
    };
  }, [isActive, isAppActive, updateInterval, shakeThreshold, triggerShake]);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      if (shakeTimerRef.current) {
        clearTimeout(shakeTimerRef.current);
        shakeTimerRef.current = null;
      }
      if (simTimerRef.current) {
        clearTimeout(simTimerRef.current);
        simTimerRef.current = null;
      }
    };
  }, []);

  const simulateShake = useCallback(() => {
    setData({ x: 1.2, y: 1.6, z: 0.9 });
    triggerShake();
    if (simTimerRef.current) {
      clearTimeout(simTimerRef.current);
    }
    simTimerRef.current = setTimeout(() => {
      if (isMountedRef.current) {
        setData({ x: 0.05, y: 0.98, z: 0.12 });
      }
      simTimerRef.current = null;
    }, 400);
  }, [triggerShake]);

  return {
    data,
    history,
    isActive,
    isShaking,
    shakeCount,
    isAvailable,
    setIsActive,
    simulateShake,
    magnitude: Math.sqrt(data.x * data.x + data.y * data.y + data.z * data.z),
  };
}
