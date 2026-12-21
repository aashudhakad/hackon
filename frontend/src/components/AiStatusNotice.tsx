'use client';

import { useState } from 'react';
import { Info, X } from 'lucide-react';
import { AiMeta } from '@/lib/types';

interface AiStatusNoticeProps {
  aiMeta: AiMeta;
  onDismiss: () => void;
}

const LABELS: Record<AiMeta['status'], string> = {
  ok: 'Instant catalog matches',
  rate_limited: 'AI servers busy. Showing instant catalog matches.',
  quota_exhausted: 'Daily AI limit reached. Showing instant catalog matches.',
  unavailable: 'AI assistant temporarily unavailable. Showing instant catalog matches.',
};

/**
 * Non-blocking inline notice shown on /shop whenever Gemini fell back to
 * deterministic catalog matching. Includes an info tooltip and dismiss button.
 */
export function AiStatusNotice({ aiMeta, onDismiss }: AiStatusNoticeProps) {
  const [showTip, setShowTip] = useState(false);

  if (!aiMeta.fallbackUsed) return null;

  const title = aiMeta.message || LABELS[aiMeta.status] || LABELS.unavailable;

  return (
    <div
      role="status"
      className="flex items-start justify-between gap-2.5 rounded-2xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs text-slate-700 shadow-sm sm:items-center sm:text-[13px]"
    >
      <div className="relative flex min-w-0 flex-1 items-start gap-2 sm:items-center">
        <button
          type="button"
          onClick={() => setShowTip((v) => !v)}
          onMouseEnter={() => setShowTip(true)}
          onMouseLeave={() => setShowTip(false)}
          aria-label="About these results"
          className="mt-0.5 shrink-0 rounded-full text-[var(--accent)] transition hover:opacity-80 sm:mt-0"
        >
          <Info className="h-4 w-4" strokeWidth={1.75} />
        </button>
        <span className="min-w-0 break-words leading-snug">{title}</span>

        {showTip && (
          <div className="absolute left-0 top-7 z-20 w-64 max-w-[calc(100vw-4rem)] rounded-xl border border-slate-200 bg-slate-900 px-3 py-2 text-[11px] leading-relaxed text-white shadow-lg">
            Your basket still uses live catalog stock and ratings. Try searching again in a minute for full smart ranking.
          </div>
        )}
      </div>

      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss notice"
        className="shrink-0 rounded-lg p-1 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
      >
        <X className="h-3.5 w-3.5" strokeWidth={2} />
      </button>
    </div>
  );
}
