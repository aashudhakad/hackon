'use client';

import { usePathname } from 'next/navigation';
import { ReactNode, useEffect } from 'react';
import { useCart } from '@/lib/cart';
import { ToastProvider } from '@/lib/toast';
import { ToastViewport } from '@/components/ToastViewport';
import { TourProvider } from '@/lib/tour';
import { TourOverlay } from '@/components/TourOverlay';
import { Navbar } from './Navbar';
import { Footer } from './Footer';
import { BottomNav } from './BottomNav';

/**
 * Global layout shell. Reads the active shopping `mode` and applies the
 * matching theme class (`theme-quick` / `theme-flash`) + background to the whole
 * app, then frames every page with the responsive Navbar, Footer, and a
 * mobile BottomNav.
 *
 * Also fires a single silent, non-blocking GET /health ping on mount to wake
 * cold-starting backend instances without ever surfacing errors to the user.
 *
 * Auth pages (login/signup/oauth callback/logout) are rendered bare so they can
 * present their own full-screen layouts. Routes that own a sticky bottom CTA
 * (shop, cart, checkout) suppress the mobile BottomNav to avoid overlap.
 */
const BARE_ROUTES = ['/login', '/signup', '/logout', '/auth/callback'];
const NO_BOTTOM_NAV = ['/shop', '/cart', '/checkout'];

let warmUpSent = false;

export function AppShell({ children }: { children: ReactNode }) {
  const { mode, count } = useCart();
  const pathname = usePathname();

  useEffect(() => {
    if (warmUpSent) return;
    warmUpSent = true;
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 35_000);
    fetch('/health', { method: 'GET', cache: 'no-store', signal: controller.signal })
      .catch(() => {
        // Silent best-effort warm-up: never block or break the UI.
      })
      .finally(() => {
        window.clearTimeout(timer);
      });
  }, []);

  const themeClass = mode === 'flash' ? 'theme-flash' : 'theme-quick';
  const isBare = BARE_ROUTES.some((r) => pathname === r || pathname.startsWith(`${r}/`));

  if (isBare) {
    return (
      <ToastProvider>
        <div className={`${themeClass} min-h-screen transition-colors duration-300`}>{children}</div>
        <ToastViewport />
      </ToastProvider>
    );
  }

  const showBottomNav = !NO_BOTTOM_NAV.some((r) => pathname === r || pathname.startsWith(`${r}/`));
  const hasShopSummaryBar = pathname === '/shop' && count > 0;

  return (
    <ToastProvider>
      <TourProvider>
        <div
          className={`${themeClass} flex min-h-screen flex-col transition-colors duration-300 ${
            hasShopSummaryBar ? 'pb-24 sm:pb-20' : ''
          }`}
        >
          <Navbar />
          <main className={`flex-1 ${showBottomNav ? 'pb-16 md:pb-0' : ''}`}>{children}</main>
          <Footer />
          {showBottomNav && <BottomNav />}
          <TourOverlay />
          <ToastViewport />
        </div>
      </TourProvider>
    </ToastProvider>
  );
}
