'use client';

import { CheckCircle2, Undo2, X } from 'lucide-react';
import { useToast } from '@/lib/toast';

/**
 * Floating toast container positioned below the header so it never collides
 * with BottomNav, TourOverlay mobile cards, or the fixed /shop bottom bar.
 */
export function ToastViewport() {
  const { toasts, dismissToast, pauseToast, resumeToast } = useToast();

  if (toasts.length === 0) return null;

  return (
    <div
      className="pointer-events-none fixed inset-x-3 top-16 z-50 flex flex-col gap-2 sm:left-auto sm:right-4 sm:top-20 sm:w-80"
      aria-live="polite"
      aria-atomic="false"
    >
      {toasts.map((toast) => (
        <div
          key={toast.id}
          role="status"
          onMouseEnter={() => pauseToast(toast.id)}
          onMouseLeave={() => resumeToast(toast.id)}
          className="pointer-events-auto flex items-center gap-2.5 rounded-2xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs text-slate-800 shadow-lg transition-all duration-200 sm:text-sm"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--accent)]" strokeWidth={2} />
          <span className="min-w-0 flex-1 truncate font-medium">{toast.message}</span>

          {toast.actionLabel && toast.onAction && (
            <button
              type="button"
              onClick={() => {
                toast.onAction?.();
                dismissToast(toast.id);
              }}
              className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-[var(--accent-soft)] px-2 py-1 text-xs font-semibold text-[var(--accent)] transition hover:opacity-85 active:scale-[0.98] motion-reduce:transition-none"
            >
              <Undo2 className="h-3 w-3" strokeWidth={2} />
              <span>{toast.actionLabel}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => dismissToast(toast.id)}
            aria-label="Dismiss notification"
            className="shrink-0 rounded-lg p-1 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-3.5 w-3.5" strokeWidth={2} />
          </button>
        </div>
      ))}
    </div>
  );
}
