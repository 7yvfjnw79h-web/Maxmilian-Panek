import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api } from '../lib/api.js';

const PlanCtx = createContext({ plan: 'free', billing: null, reload: () => {} });

export function PlanProvider({ children }) {
  const [billing, setBilling] = useState(null);
  const reload = useCallback(() => api.get('/billing').then(setBilling).catch(() => {}), []);
  useEffect(() => { reload(); }, [reload]);
  return <PlanCtx.Provider value={{ plan: billing?.plan ?? 'free', billing, reload }}>{children}</PlanCtx.Provider>;
}

export const usePlan = () => useContext(PlanCtx);
