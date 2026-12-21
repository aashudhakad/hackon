'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Zap } from 'lucide-react';
import { useCart } from '@/lib/cart';
import { useTour } from '@/lib/tour';

/**
 * Global footer. Mobile-first grid aligned to `max-w-5xl`.
 */
export function Footer() {
  const router = useRouter();
  const { setMode } = useCart();
  const { startTour } = useTour();

  const handleModeLink = (nextMode: 'quick' | 'flash') => {
    setMode(nextMode);
    router.push('/');
  };

  return (
    <footer className="mt-auto border-t border-slate-200 bg-white">
      <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
        <div className="grid grid-cols-2 gap-8 md:grid-cols-4">
          {/* Brand block */}
          <div className="col-span-2 md:col-span-1">
            <Link href="/" className="flex items-center gap-2" aria-label="ClickOn home">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--accent)] text-white shadow-sm transition-colors duration-200">
                <Zap className="h-5 w-5" fill="currentColor" strokeWidth={1.75} />
              </span>
              <span className="text-lg font-extrabold tracking-tight text-slate-900">
                Click<span className="text-[var(--accent)] transition-colors duration-200">On</span>
              </span>
            </Link>
            <p className="mt-3 max-w-xs text-sm leading-relaxed text-slate-600">
              Groceries and essentials packed by what you need, not endless scrolling.
            </p>
          </div>

          {/* Shop */}
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Shop
            </h3>
            <ul className="mt-3 space-y-2">
              <li>
                <Link href="/" className="text-sm text-slate-600 transition-colors hover:text-slate-900">
                  Home
                </Link>
              </li>
              <li>
                <Link href="/cart" className="text-sm text-slate-600 transition-colors hover:text-slate-900">
                  Cart
                </Link>
              </li>
              <li>
                <Link href="/orders" className="text-sm text-slate-600 transition-colors hover:text-slate-900">
                  Orders
                </Link>
              </li>
            </ul>
          </div>

          {/* Company */}
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Company
            </h3>
            <ul className="mt-3 space-y-2">
              <li>
                <Link href="/about" className="text-sm text-slate-600 transition-colors hover:text-slate-900">
                  About Us
                </Link>
              </li>
              <li>
                <Link href="/about#team" className="text-sm text-slate-600 transition-colors hover:text-slate-900">
                  Our Team
                </Link>
              </li>
              <li>
                <button
                  type="button"
                  onClick={startTour}
                  className="text-sm text-slate-600 transition-colors hover:text-slate-900"
                >
                  Take a tour
                </button>
              </li>
            </ul>
          </div>

          {/* Modes */}
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Modes
            </h3>
            <ul className="mt-3 space-y-2">
              <li>
                <button
                  type="button"
                  onClick={() => handleModeLink('quick')}
                  className="text-sm text-slate-600 transition-colors hover:text-slate-900"
                >
                  Quick Mode
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => handleModeLink('flash')}
                  className="text-sm text-slate-600 transition-colors hover:text-slate-900"
                >
                  Flash Mode
                </button>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-center justify-between gap-2 border-t border-slate-200 pt-6 sm:flex-row">
          <p className="text-xs text-slate-500">© 2026 ClickOn</p>
          <p className="text-xs text-slate-500">Fast baskets, zero clutter.</p>
        </div>
      </div>
    </footer>
  );
}
