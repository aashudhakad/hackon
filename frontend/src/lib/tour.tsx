'use client';

import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';
import { usePathname, useRouter } from 'next/navigation';

export const TOUR_STORAGE_KEY = 'clickon_tour_seen';

export interface TourStep {
  id: string;
  selector: string;
  title: string;
  body: string;
}

export const TOUR_STEPS: readonly TourStep[] = [
  {
    id: 'mode-toggle',
    selector: '[data-tour="mode-toggle"]',
    title: 'Choose Quick or Flash Mode',
    body: 'Use Quick Mode to pick brands per item, or switch to Flash Mode for instant Budget, Balanced, and Premium baskets.',
  },
  {
    id: 'intent-bar',
    selector: '[data-tour="intent-bar"]',
    title: 'Type, Speak, or Snap a Photo',
    body: 'Enter a meal, craving, or errand. You can also tap the mic to speak or upload a photo of ingredients.',
  },
  {
    id: 'sample-chips',
    selector: '[data-tour="sample-chips"]',
    title: 'One-Tap Starter Ideas',
    body: 'Want to see it in action fast? Tap any chip here to build a full basket in one click.',
  },
  {
    id: 'ready-baskets',
    selector: '[data-tour="ready-baskets"]',
    title: '6 Instant Ready Baskets',
    body: 'Skip typing altogether and open a pre-built basket filled with live in-stock items.',
  },
  {
    id: 'guest-nav',
    selector: '[data-tour="guest-nav"]',
    title: 'Try Checkout with Guest Demo',
    body: 'Use Guest Demo on the sign-in screen to test cart, checkout, and order tracking with no signup needed.',
  },
];

interface TourContextValue {
  isOpen: boolean;
  startTour: () => void;
  closeTour: () => void;
}

const TourContext = createContext<TourContextValue | undefined>(undefined);

export function TourProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(false);
  const [pendingStart, setPendingStart] = useState(false);

  const closeTour = useCallback(() => {
    setIsOpen(false);
    setPendingStart(false);
    try {
      localStorage.setItem(TOUR_STORAGE_KEY, '1');
    } catch {
      // Ignore storage errors (private browsing, etc.).
    }
  }, []);

  const startTour = useCallback(() => {
    if (pathname !== '/') {
      setPendingStart(true);
      router.push('/');
      return;
    }
    setIsOpen(true);
  }, [pathname, router]);

  // Trigger a pending replay once navigation back to `/` settles.
  useEffect(() => {
    if (!pendingStart || pathname !== '/') return;
    const timer = window.setTimeout(() => {
      setPendingStart(false);
      setIsOpen(true);
    }, 350);
    return () => window.clearTimeout(timer);
  }, [pendingStart, pathname]);

  // Auto-open once for first-time visitors on `/` when viewport height is adequate.
  useEffect(() => {
    if (pathname !== '/') return;
    if (typeof window === 'undefined' || window.innerHeight < 560) return;

    let seen = false;
    try {
      seen = localStorage.getItem(TOUR_STORAGE_KEY) === '1';
    } catch {
      return;
    }
    if (seen) return;

    const timer = window.setTimeout(() => {
      const loadingActive = Boolean(
        document.querySelector('[role="status"][aria-live="polite"]'),
      );
      if (!loadingActive) {
        setIsOpen(true);
      }
    }, 600);

    return () => window.clearTimeout(timer);
  }, [pathname]);

  // Close tour cleanly if user navigates off `/`.
  useEffect(() => {
    if (isOpen && pathname !== '/') {
      setIsOpen(false);
    }
  }, [isOpen, pathname]);

  return (
    <TourContext.Provider value={{ isOpen, startTour, closeTour }}>
      {children}
    </TourContext.Provider>
  );
}

export function useTour(): TourContextValue {
  const ctx = useContext(TourContext);
  if (!ctx) {
    throw new Error('useTour must be used within a TourProvider');
  }
  return ctx;
}
