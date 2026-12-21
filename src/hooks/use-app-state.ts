import { useEffect, useRef, useState } from 'react';
import { AppState, type AppStateStatus } from 'react-native';

export interface UseAppStateOptions {
  onForeground?: () => void;
  onBackground?: () => void;
  onChange?: (nextState: AppStateStatus, previousState: AppStateStatus) => void;
}

function normalizeAppState(state: string | null | undefined): AppStateStatus {
  if (
    state === 'active' ||
    state === 'background' ||
    state === 'inactive' ||
    state === 'extension' ||
    state === 'unknown'
  ) {
    return state;
  }
  return 'unknown';
}

export function useAppState(options: UseAppStateOptions = {}) {
  const [appState, setAppState] = useState<AppStateStatus>(() =>
    normalizeAppState(AppState.currentState)
  );
  const previousStateRef = useRef<AppStateStatus>(normalizeAppState(AppState.currentState));

  const onForegroundRef = useRef(options.onForeground);
  const onBackgroundRef = useRef(options.onBackground);
  const onChangeRef = useRef(options.onChange);

  useEffect(() => {
    onForegroundRef.current = options.onForeground;
    onBackgroundRef.current = options.onBackground;
    onChangeRef.current = options.onChange;
  }, [options.onForeground, options.onBackground, options.onChange]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (nextState) => {
      const previousState = previousStateRef.current;
      previousStateRef.current = nextState;
      setAppState(nextState);

      onChangeRef.current?.(nextState, previousState);

      if (previousState !== 'active' && nextState === 'active') {
        onForegroundRef.current?.();
      } else if (previousState === 'active' && (nextState === 'background' || nextState === 'inactive')) {
        onBackgroundRef.current?.();
      }
    });

    return () => {
      subscription.remove();
    };
  }, []);

  return {
    appState,
    isActive: appState === 'active',
    isBackground: appState === 'background',
    isInactive: appState === 'inactive',
  };
}
