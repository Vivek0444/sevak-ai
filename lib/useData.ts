'use client';

import { DependencyList, useCallback, useEffect, useState } from 'react';
import { isOffline, ONLINE_EVENT } from './native';

/**
 * Load data in the browser (the mobile app has no server), re-running when deps change.
 * `error` is set when loading failed (e.g. no internet) so screens don't show a misleading
 * empty state; `reload` retries.
 */
export function useData<T>(
  load: () => Promise<T>,
  deps: DependencyList
): { data: T | null; loading: boolean; error: boolean; reload: () => void } {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const reload = useCallback(() => setAttempt((n) => n + 1), []);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(false);
    // Phone knows it's offline → say so now instead of waiting ~20s for the request to time out.
    (isOffline() ? Promise.reject(new Error('offline')) : load())
      .then((result) => {
        if (!cancelled) setData(result);
      })
      .catch(() => {
        if (!cancelled) {
          setData(null);
          setError(true);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, attempt]);

  // Connection came back after a failed load → try again by itself.
  useEffect(() => {
    if (!error) return;
    window.addEventListener(ONLINE_EVENT, reload);
    window.addEventListener('online', reload);
    return () => {
      window.removeEventListener(ONLINE_EVENT, reload);
      window.removeEventListener('online', reload);
    };
  }, [error, reload]);

  return { data, loading, error, reload };
}
