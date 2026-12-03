import { useCallback, useSyncExternalStore } from 'react';

/**
 * Subscribes to a CSS media query via useSyncExternalStore without cascading mount re-renders.
 */
export const useMediaQuery = (query, serverFallback = false) => {
  const subscribe = useCallback(
    (onStoreChange) => {
      if (typeof window === 'undefined') return () => {};
      const mediaQuery = window.matchMedia(query);
      mediaQuery.addEventListener('change', onStoreChange);
      return () => mediaQuery.removeEventListener('change', onStoreChange);
    },
    [query]
  );

  const getSnapshot = useCallback(
    () => (typeof window !== 'undefined' ? window.matchMedia(query).matches : serverFallback),
    [query, serverFallback]
  );

  return useSyncExternalStore(subscribe, getSnapshot, () => serverFallback);
};
