import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { ApiError, isApiError } from '../lib/api';
import './FeedbackContext.css';

type ToastTone = 'info' | 'success' | 'warning' | 'error';

type ToastInput = {
  tone?: ToastTone;
  message: string;
  actionLabel?: string;
  onAction?: () => void | Promise<void>;
  durationMs?: number;
};

type ToastItem = ToastInput & {
  id: string;
};

interface FeedbackContextType {
  isOnline: boolean;
  pushToast: (input: ToastInput) => void;
  pushApiError: (error: unknown, retryAction?: () => void | Promise<void>) => void;
}

const FeedbackContext = createContext<FeedbackContextType | null>(null);

function toneFromError(error: unknown): ToastTone {
  if (isApiError(error) && error.code === 'network') return 'warning';
  return 'error';
}

function messageFromError(error: unknown) {
  if (error instanceof ApiError) return error.message;
  if (error instanceof Error) return error.message;
  return 'Something went wrong.';
}

export function FeedbackProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [isOnline, setIsOnline] = useState(() => navigator.onLine);

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const pushToast = useCallback((input: ToastInput) => {
    const toast: ToastItem = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      tone: input.tone ?? 'info',
      message: input.message,
      actionLabel: input.actionLabel,
      onAction: input.onAction,
      durationMs: input.durationMs ?? 5000,
    };
    setToasts((prev) => [...prev, toast]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== toast.id));
    }, toast.durationMs);
  }, []);

  const pushApiError = useCallback((error: unknown, retryAction?: () => void | Promise<void>) => {
    pushToast({
      tone: toneFromError(error),
      message: messageFromError(error),
      actionLabel: retryAction ? 'Retry' : undefined,
      onAction: retryAction,
      durationMs: 7000,
    });
  }, [pushToast]);

  const value = useMemo<FeedbackContextType>(() => ({
    isOnline,
    pushToast,
    pushApiError,
  }), [isOnline, pushToast, pushApiError]);

  return (
    <FeedbackContext.Provider value={value}>
      {!isOnline && (
        <div className="global-offline-banner">
          You are offline. Changes may fail until connection is restored.
        </div>
      )}
      {children}
      <div className="global-toast-stack" aria-live="polite" aria-atomic="true">
        {toasts.map((toast) => (
          <div key={toast.id} className={`global-toast tone-${toast.tone ?? 'info'}`}>
            <p>{toast.message}</p>
            {toast.actionLabel && toast.onAction && (
              <button
                type="button"
                className="global-toast-action"
                onClick={() => {
                  void toast.onAction?.();
                  setToasts((prev) => prev.filter((item) => item.id !== toast.id));
                }}
              >
                {toast.actionLabel}
              </button>
            )}
          </div>
        ))}
      </div>
    </FeedbackContext.Provider>
  );
}

export function useFeedback() {
  const ctx = useContext(FeedbackContext);
  if (!ctx) throw new Error('useFeedback must be used within FeedbackProvider');
  return ctx;
}

