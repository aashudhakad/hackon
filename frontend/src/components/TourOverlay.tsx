'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { X } from 'lucide-react';
import { TOUR_STEPS, useTour } from '@/lib/tour';

interface RectBox {
  top: number;
  left: number;
  width: number;
  height: number;
}

const SPOTLIGHT_PAD = 8;
const CARD_WIDTH_DESKTOP = 320;
const CARD_EST_HEIGHT = 196;

function findVisibleElement(selector: string): HTMLElement | null {
  if (typeof document === 'undefined') return null;
  const el = document.querySelector(selector);
  if (!(el instanceof HTMLElement)) return null;
  const cs = getComputedStyle(el);
  if (cs.display === 'none' || cs.visibility === 'hidden' || cs.opacity === '0') return null;
  const rect = el.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return null;
  return el;
}

/**
 * Lightweight, Tailwind-native spotlight onboarding overlay.
 * Inherits `--accent` automatically for both Quick (teal) and Flash (orange) modes.
 */
export function TourOverlay() {
  const { isOpen, closeTour } = useTour();
  const [stepIndex, setStepIndex] = useState(0);
  const [targetRect, setTargetRect] = useState<RectBox | null>(null);
  const [isMobile, setIsMobile] = useState(false);

  const visibleSteps = useMemo(() => {
    if (!isOpen) return [];
    return TOUR_STEPS.filter((step) => findVisibleElement(step.selector) !== null);
  }, [isOpen]);

  const currentStep = visibleSteps[stepIndex];

  // Reset step cursor whenever the tour opens.
  useEffect(() => {
    if (isOpen) setStepIndex(0);
  }, [isOpen]);

  const measureCurrent = useCallback(() => {
    if (!currentStep) {
      setTargetRect(null);
      return;
    }
    setIsMobile(window.innerWidth < 640);
    const el = findVisibleElement(currentStep.selector);
    if (!el) {
      setTargetRect(null);
      return;
    }
    const r = el.getBoundingClientRect();
    setTargetRect({
      top: Math.max(0, r.top - SPOTLIGHT_PAD),
      left: Math.max(0, r.left - SPOTLIGHT_PAD),
      width: Math.min(window.innerWidth, r.width + SPOTLIGHT_PAD * 2),
      height: r.height + SPOTLIGHT_PAD * 2,
    });
  }, [currentStep]);

  // If no tour targets are visible on the current view, close gracefully.
  useEffect(() => {
    if (isOpen && visibleSteps.length === 0) {
      closeTour();
    }
  }, [isOpen, visibleSteps.length, closeTour]);

  // Scroll active target into view and track position across scroll/resize.
  useEffect(() => {
    if (!isOpen || !currentStep) return;
    const el = findVisibleElement(currentStep.selector);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
    measureCurrent();

    const settleTimer = window.setTimeout(measureCurrent, 320);
    window.addEventListener('scroll', measureCurrent, { passive: true });
    window.addEventListener('resize', measureCurrent);
    return () => {
      window.clearTimeout(settleTimer);
      window.removeEventListener('scroll', measureCurrent);
      window.removeEventListener('resize', measureCurrent);
    };
  }, [isOpen, currentStep, measureCurrent]);

  const handleNext = useCallback(() => {
    if (stepIndex >= visibleSteps.length - 1) {
      closeTour();
    } else {
      setStepIndex((i) => Math.min(visibleSteps.length - 1, i + 1));
    }
  }, [stepIndex, visibleSteps.length, closeTour]);

  const handleBack = useCallback(() => {
    setStepIndex((i) => Math.max(0, i - 1));
  }, []);

  // Keyboard shortcuts: Escape (skip), ArrowRight (next), ArrowLeft (back).
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeTour();
      else if (e.key === 'ArrowRight') handleNext();
      else if (e.key === 'ArrowLeft') handleBack();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, closeTour, handleNext, handleBack]);

  if (!isOpen || !currentStep || !targetRect) return null;

  const isFirst = stepIndex === 0;
  const isLast = stepIndex === visibleSteps.length - 1;

  // Smart desktop popover placement (below target if space permits, else above, clamped in viewport).
  let desktopStyle: React.CSSProperties | undefined;
  if (!isMobile && typeof window !== 'undefined') {
    const gap = 14;
    const spaceBelow = window.innerHeight - (targetRect.top + targetRect.height);
    const top =
      spaceBelow >= CARD_EST_HEIGHT + gap
        ? targetRect.top + targetRect.height + gap
        : Math.max(16, targetRect.top - CARD_EST_HEIGHT - gap);
    const rawLeft = targetRect.left + targetRect.width / 2 - CARD_WIDTH_DESKTOP / 2;
    const left = Math.max(16, Math.min(window.innerWidth - CARD_WIDTH_DESKTOP - 16, rawLeft));
    desktopStyle = { top, left, width: CARD_WIDTH_DESKTOP };
  }

  return (
    <div
      className="fixed inset-0 z-[70]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="clickon-tour-title"
    >
      {/* Click-blocker backdrop */}
      <div
        className="fixed inset-0"
        onClick={closeTour}
        aria-hidden="true"
      />

      {/* Spotlight cutout ring + dimmed surrounding mask */}
      <div
        className="pointer-events-none fixed rounded-2xl ring-2 ring-[var(--accent)] transition-all duration-300 ease-out"
        style={{
          top: targetRect.top,
          left: targetRect.left,
          width: targetRect.width,
          height: targetRect.height,
          boxShadow: '0 0 0 9999px rgba(15, 23, 42, 0.58)',
        }}
        aria-hidden="true"
      />

      {/* Tour Card */}
      <div
        style={desktopStyle}
        className={
          isMobile
            ? 'fixed inset-x-3 bottom-20 mx-auto max-w-md rounded-2xl border border-slate-200 bg-white p-4 shadow-xl'
            : 'fixed rounded-2xl border border-slate-200 bg-white p-5 shadow-xl transition-all duration-300 ease-out'
        }
      >
        <div className="mb-2 flex items-start justify-between gap-3">
          <span className="inline-flex rounded-full bg-[var(--accent-soft)] px-2.5 py-0.5 text-[11px] font-semibold tabular-nums text-[var(--accent)]">
            Step {stepIndex + 1} of {visibleSteps.length}
          </span>
          <button
            type="button"
            onClick={closeTour}
            className="inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-xs font-medium text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
            aria-label="Skip tour"
          >
            <span>Skip</span>
            <X className="h-3.5 w-3.5" strokeWidth={2} />
          </button>
        </div>

        <h3 id="clickon-tour-title" className="text-sm font-bold text-slate-900 sm:text-base">
          {currentStep.title}
        </h3>
        <p className="mt-1 text-xs leading-relaxed text-slate-600 sm:text-sm">
          {currentStep.body}
        </p>

        <div className="mt-4 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5" aria-hidden="true">
            {visibleSteps.map((s, idx) => (
              <span
                key={s.id}
                className={`h-1.5 rounded-full transition-all ${
                  idx === stepIndex ? 'w-5 bg-[var(--accent)]' : 'w-1.5 bg-slate-200'
                }`}
              />
            ))}
          </div>

          <div className="flex items-center gap-2">
            {!isFirst && (
              <button
                type="button"
                onClick={handleBack}
                className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                Back
              </button>
            )}
            <button
              type="button"
              onClick={handleNext}
              className="rounded-xl bg-[var(--accent)] px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-[var(--accent-hover)]"
            >
              {isLast ? 'Done' : 'Next'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
