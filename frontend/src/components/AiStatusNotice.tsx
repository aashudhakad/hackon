'use client';

import { useEffect, useRef, useState } from 'react';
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
 * deterministic catalog matching. Separates hover and click/pin state so
 * clicking or tapping the info icon never races with mouseenter.
 */
export function AiStatusNotice({ aiMeta, onDismiss }: AiStatusNoticeProps) {
  const [hovered, setHovered] = useState(false);
  const [pinned, setPinned] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const isOpen = hovered || pinned;

  useEffect(() => {
    if (!pinned) return;

    const handleDocClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setPinned(false);
        setHovered(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPinned(false);
        setHovered(false);
      }
    };

    document.addEventListener('mousedown', handleDocClick);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleDocClick);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [pinned]);

  if (!aiMeta.fallbackUsed) return null;

  const title = aiMeta.message || LABELS[aiMeta.status] || LABELS.unavailable;

  return (
    <div
      ref={containerRef}
      role="status"
      className="flex items-start justify-between gap-2.5 rounded-2xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs text-slate-700 shadow-sm sm:items-center sm:text-[13px]"
    >
      <div className="relative flex min-w-0 flex-1 items-start gap-2 sm:items-center">
        <button
          type="button"
          onMouseEnter={() => setHovered(true)}
          onMouseLeave={() => setHovered(false)}
          onFocus={() => setHovered(true)}
          onBlur={() => setHovered(false)}
          onClick={() => {
            setPinned((prev) => {
              const next = !prev;
              if (!next) setHovered(false);
              return next;
            });
          }}
          aria-label="About these results"
          aria-expanded={isOpen}
          className="mt-0.5 shrink-0 rounded-full text-[var(--accent)] transition hover:opacity-80 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-ring)] sm:mt-0"
        >
          <Info className="h-4 w-4" strokeWidth={1.75} />
        </button>
        <span className="min-w-0 break-words leading-snug">{title}</span>

        {isOpen && (
          <div
            role="tooltip"
            className="absolute left-0 top-7 z-20 w-64 max-w-[calc(100vw-4rem)] rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-[11px] leading-relaxed text-white shadow-lg"
          >
            Your basket still uses live catalog stock and ratings. Try searching again in a minute for full smart ranking.
          </div>
        )}
      </div>

      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss notice"
        className="shrink-0 rounded-lg p-1 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-ring)]"
      >
        <X className="h-3.5 w-3.5" strokeWidth={2} />
      </button>
    </div>
  );
}
