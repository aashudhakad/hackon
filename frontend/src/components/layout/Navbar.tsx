'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Zap, Info, Package } from 'lucide-react';
import { useCart } from '@/lib/cart';
import { ModeToggle } from '@/components/ModeToggle';
import { UserMenu } from '@/components/UserMenu';

/**
 * Global, responsive top navigation.
 *
 * - Brand mark follows the active mode accent (Quick = teal, Flash = burnt orange).
 * - Desktop shows primary links + the Quick/Flash mode toggle (hidden on `/` and
 *   `/shop`, which render their own mode controls with page-specific behavior).
 */
export function Navbar() {
  const pathname = usePathname();
  const { mode, setMode } = useCart();

  const ownsModeToggle = pathname === '/' || pathname === '/shop';
  const isFlash = mode === 'flash';

  const navLinks = [
    { href: '/', label: 'Home', icon: Zap },
    { href: '/orders', label: 'Orders', icon: Package },
    { href: '/about', label: 'About', icon: Info },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur-sm transition-colors duration-200">
      <nav className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-2 px-3 sm:h-16 sm:gap-3 sm:px-6">
        {/* Brand */}
        <Link
          href="/"
          className="flex shrink-0 items-center gap-2 rounded-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-ring)]"
          aria-label="ClickOn home"
        >
          <span
            className="flex h-8 w-8 items-center justify-center rounded-xl bg-[var(--accent)] text-white shadow-sm transition-colors duration-200 sm:h-9 sm:w-9"
          >
            <Zap className={`h-4 w-4 sm:h-5 sm:w-5 ${isFlash ? 'flash-bolt' : ''}`} fill="currentColor" strokeWidth={1.75} />
          </span>
          <span className="text-base font-extrabold tracking-tight text-slate-900 sm:text-lg">
            Click<span className="text-[var(--accent)] transition-colors duration-200">On</span>
          </span>
        </Link>

        {/* Desktop nav links */}
        <div className="hidden items-center gap-1 md:flex">
          {navLinks.map(({ href, label }) => {
            const active = href === '/' ? pathname === '/' : pathname === href || pathname.startsWith(`${href}/`);
            return (
              <Link
                key={href}
                href={href}
                className={`rounded-xl px-3 py-1.5 text-sm font-semibold transition-colors duration-200 ${
                  active
                    ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                {label}
              </Link>
            );
          })}
        </div>

        {/* Right cluster */}
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-3">
          {!ownsModeToggle && (
            <div className="hidden sm:block">
              <ModeToggle mode={mode} onChange={setMode} />
            </div>
          )}
          <UserMenu />
        </div>
      </nav>
    </header>
  );
}
