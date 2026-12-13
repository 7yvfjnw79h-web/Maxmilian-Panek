import { createContext, useCallback, useContext, useState } from 'react';
import { CheckCircle2, AlertCircle, X } from 'lucide-react';

const ToastCtx = createContext(null);

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const dismiss = useCallback((id) => setToasts((t) => t.filter((x) => x.id !== id)), []);
  const push = useCallback((message, type = 'success') => {
    const id = Math.random().toString(36).slice(2);
    setToasts((t) => [...t.slice(-2), { id, message, type }]);
    setTimeout(() => dismiss(id), type === 'error' ? 6000 : 3500);
  }, [dismiss]);
  const toast = { success: (m) => push(m, 'success'), error: (m) => push(m, 'error') };

  return (
    <ToastCtx.Provider value={toast}>
      {children}
      <div className="fixed z-[60] bottom-24 md:bottom-6 left-1/2 -translate-x-1/2 md:left-auto md:right-6 md:translate-x-0 flex flex-col gap-2 w-[calc(100%-2rem)] max-w-sm" aria-live="polite" role="status">
        {toasts.map((t) => (
          <div key={t.id} className="animate-pop flex items-start gap-3 rounded-2xl bg-ink-900 text-cream-50 px-4 py-3 shadow-[var(--shadow-lift)]">
            {t.type === 'error' ? <AlertCircle className="size-5 shrink-0 text-clay-100" /> : <CheckCircle2 className="size-5 shrink-0 text-sage-300" />}
            <p className="text-sm flex-1 leading-snug">{t.message}</p>
            <button onClick={() => dismiss(t.id)} className="text-cream-400 hover:text-cream-50" aria-label="Dismiss"><X className="size-4" /></button>
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}

export const useToast = () => useContext(ToastCtx);
