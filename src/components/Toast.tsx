import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { TOAST_MS, ToastContext, type ToastAction } from './useToast';

interface ToastState {
  id: number;
  message: string;
  action?: ToastAction | undefined;
}

/** Um aviso por vez, embaixo da tela, que some em 6 s. Um novo substitui o anterior. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<ToastState>();

  const show = useCallback((message: string, action?: ToastAction) => {
    setToast((old) => ({ id: (old?.id ?? 0) + 1, message, action }));
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(undefined), TOAST_MS);
    return () => clearTimeout(timer);
  }, [toast]);

  return (
    <ToastContext.Provider value={{ show }}>
      {children}
      <div
        role="status"
        className="fixed inset-x-0 bottom-[calc(5rem+env(safe-area-inset-bottom))] z-20 flex justify-center px-5 md:bottom-6"
      >
        {toast && (
          <div className="flex items-center gap-4 rounded-lg bg-text px-4 py-3 text-sm text-bg shadow-lg">
            <span>{toast.message}</span>
            {toast.action && (
              <button
                type="button"
                className="min-h-11 font-semibold underline"
                onClick={() => {
                  toast.action!.onAction();
                  setToast(undefined);
                }}
              >
                {toast.action.label}
              </button>
            )}
          </div>
        )}
      </div>
    </ToastContext.Provider>
  );
}
