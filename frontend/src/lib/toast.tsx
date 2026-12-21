'use client';

import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';

export interface ToastOptions {
  message: string;
  actionLabel?: string;
  onAction?: () => void;
  durationMs?: number;
}

export interface ToastItem {
  id: string;
  message: string;
  actionLabel?: string;
  onAction?: () => void;
}

interface ToastTimerMeta {
  timerId: ReturnType<typeof setTimeout> | null;
  startedAt: number;
  remainingMs: number;
}

interface ToastContextValue {
  toasts: ToastItem[];
  showToast: (opts: ToastOptions) => void;
  dismissToast: (id: string) => void;
  pauseToast: (id: string) => void;
  resumeToast: (id: string) => void;
}

const MAX_VISIBLE = 2;
const DEFAULT_DURATION_MS = 3500;

const ToastContext = createContext<ToastContextValue | undefined>(undefined);

export function shortProductName(name: string, maxLen = 28): string {
  const clean = name.trim();
  if (clean.length <= maxLen) return clean;
  return clean.slice(0, maxLen - 1).trimEnd() + '…';
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const timersRef = useRef<Map<string, ToastTimerMeta>>(new Map());
  const seqRef = useRef(0);

  const clearTimer = useCallback((id: string) => {
    const meta = timersRef.current.get(id);
    if (meta?.timerId) clearTimeout(meta.timerId);
    timersRef.current.delete(id);
  }, []);

  const dismissToast = useCallback(
    (id: string) => {
      clearTimer(id);
      setToasts((prev) => prev.filter((t) => t.id !== id));
    },
    [clearTimer],
  );

  const scheduleDismiss = useCallback(
    (id: string, ms: number) => {
      const existing = timersRef.current.get(id);
      if (existing?.timerId) clearTimeout(existing.timerId);
      const timerId = setTimeout(() => dismissToast(id), ms);
      timersRef.current.set(id, { timerId, startedAt: Date.now(), remainingMs: ms });
    },
    [dismissToast],
  );

  const showToast = useCallback(
    ({ message, actionLabel, onAction, durationMs = DEFAULT_DURATION_MS }: ToastOptions) => {
      seqRef.current += 1;
      const id = `toast-${seqRef.current}-${Date.now()}`;
      const item: ToastItem = { id, message, actionLabel, onAction };

      setToasts((prev) => {
        const next = [...prev, item];
        if (next.length > MAX_VISIBLE) {
          const evicted = next.slice(0, next.length - MAX_VISIBLE);
          evicted.forEach((e) => clearTimer(e.id));
          return next.slice(-MAX_VISIBLE);
        }
        return next;
      });

      scheduleDismiss(id, durationMs);
    },
    [clearTimer, scheduleDismiss],
  );

  const pauseToast = useCallback((id: string) => {
    const meta = timersRef.current.get(id);
    if (!meta || !meta.timerId) return;
    clearTimeout(meta.timerId);
    const elapsed = Date.now() - meta.startedAt;
    meta.remainingMs = Math.max(400, meta.remainingMs - elapsed);
    meta.timerId = null;
  }, []);

  const resumeToast = useCallback(
    (id: string) => {
      const meta = timersRef.current.get(id);
      if (!meta || meta.timerId) return;
      scheduleDismiss(id, meta.remainingMs);
    },
    [scheduleDismiss],
  );

  useEffect(() => {
    const map = timersRef.current;
    return () => {
      map.forEach((meta) => {
        if (meta.timerId) clearTimeout(meta.timerId);
      });
      map.clear();
    };
  }, []);

  return (
    <ToastContext.Provider value={{ toasts, showToast, dismissToast, pauseToast, resumeToast }}>
      {children}
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used within a ToastProvider');
  return ctx;
}
