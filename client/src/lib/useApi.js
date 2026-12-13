import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from './api.js';

// Loads data from the API and keeps loading/error state.
export function useApi(path, { skip = false } = {}) {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(!skip);
  const seq = useRef(0);

  const load = useCallback(async ({ silent = false } = {}) => {
    if (skip || !path) return;
    const id = ++seq.current;
    if (!silent) setLoading(true);
    setError(null);
    try {
      const d = await api.get(path);
      if (id === seq.current) setData(d);
    } catch (e) {
      if (id === seq.current) setError(e);
    } finally {
      if (id === seq.current) setLoading(false);
    }
  }, [path, skip]);

  useEffect(() => { load(); }, [load]);

  return { data, error, loading, reload: () => load({ silent: true }), setData };
}
