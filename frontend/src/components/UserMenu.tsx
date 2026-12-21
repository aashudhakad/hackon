'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth';
import { useCart } from '@/lib/cart';
import { Avatar } from './ui/Avatar';
import { LogOut, Package, User, ShoppingCart, UserPlus, ChevronDown } from 'lucide-react';

export function UserMenu() {
  const { user, isAuthenticated, isGuest, logout } = useAuth();
  const { count, clearUserCart } = useCart();
  const [isOpen, setIsOpen] = useState(false);
  const [badgeBounce, setBadgeBounce] = useState(false);
  const prevCountRef = useRef(count);
  const router = useRouter();

  useEffect(() => {
    if (count > prevCountRef.current) {
      setBadgeBounce(true);
      const t = window.setTimeout(() => setBadgeBounce(false), 250);
      prevCountRef.current = count;
      return () => window.clearTimeout(t);
    }
    prevCountRef.current = count;
  }, [count]);

  const menuRef = useRef<HTMLDivElement | null>(null);
  const buttonRef = useRef<HTMLButtonElement | null>(null);

  const displayName = useMemo(
    () => user?.displayName || user?.username || user?.email?.split('@')[0] || 'User',
    [user]
  );

  useEffect(() => {
    const onDocumentClick = (event: MouseEvent) => {
      const target = event.target as Node;
      if (
        menuRef.current &&
        !menuRef.current.contains(target) &&
        buttonRef.current &&
        !buttonRef.current.contains(target)
      ) {
        setIsOpen(false);
      }
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsOpen(false);
    };

    document.addEventListener('mousedown', onDocumentClick);
    document.addEventListener('keydown', onKeyDown);

    return () => {
      document.removeEventListener('mousedown', onDocumentClick);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  const handleLogout = () => {
    clearUserCart();
    logout();
    setIsOpen(false);
    router.push('/');
  };

  const goTo = (path: string) => {
    setIsOpen(false);
    router.push(path);
  };

  return (
    <div ref={menuRef} className="relative shrink-0">
      {!isAuthenticated || !user ? (
        <div className="flex items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={() => router.push('/login')}
            className="inline-flex rounded-xl px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 hover:text-slate-900 sm:px-3 sm:text-sm"
          >
            Log in
          </button>
          <button
            type="button"
            onClick={() => router.push('/signup')}
            aria-label="Sign up"
            className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent)] px-2.5 py-1.5 text-xs font-semibold text-[var(--accent-fg)] shadow-sm transition-colors duration-200 hover:bg-[var(--accent-hover)] sm:px-4 sm:py-2 sm:text-sm"
          >
            <UserPlus className="h-3.5 w-3.5 sm:h-4 sm:w-4" strokeWidth={1.75} />
            <span>Sign up</span>
          </button>
        </div>
      ) : (
        <div className="flex items-center gap-1 sm:gap-2">
          <button
            onClick={() => goTo('/cart')}
            className="relative inline-flex items-center justify-center rounded-xl p-2 text-slate-700 transition-colors hover:bg-slate-100 hover:text-slate-900"
            title="View Cart"
            aria-label={`Cart (${count} items)`}
          >
            <ShoppingCart className="h-5 w-5 sm:h-6 sm:w-6" strokeWidth={1.75} />
            {count > 0 && (
              <span
                className={`absolute right-0 top-0 flex h-5 min-w-5 translate-x-1/4 -translate-y-1/4 items-center justify-center rounded-full bg-red-600 px-1 text-[11px] font-bold leading-none tabular-nums text-white motion-safe:transition-transform motion-safe:duration-200 ${
                  badgeBounce ? 'scale-125' : 'scale-100'
                }`}
              >
                {count > 9 ? '9+' : count}
              </span>
            )}
          </button>

          <button
            ref={buttonRef}
            onClick={() => setIsOpen((v) => !v)}
            className="flex max-w-[320px] items-center gap-2 rounded-xl px-2 py-1.5 transition-colors hover:bg-slate-100 sm:px-3"
          >
            <Avatar src={user.profilePicture} name={displayName} size={36} />
            <span className="hidden max-w-[200px] truncate text-sm font-medium text-slate-700 lg:block">
              {displayName}
            </span>
            {isGuest && (
              <>
                <span className="inline-flex rounded-full border border-[var(--accent-border)] bg-[var(--accent-soft)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--accent)] sm:hidden">
                  Demo
                </span>
                <span className="hidden rounded-full border border-[var(--accent-border)] bg-[var(--accent-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--accent)] sm:inline-flex">
                  Guest Demo
                </span>
              </>
            )}
            <ChevronDown className={`hidden h-4 w-4 text-slate-500 transition-transform sm:block ${isOpen ? 'rotate-180' : ''}`} />
          </button>
        </div>
      )}

      {isAuthenticated && user && isOpen && (
        <div className="absolute right-0 top-full z-50 mt-2 w-72 max-w-[calc(100vw-1rem)] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-lg">
          <div className="border-b border-slate-200 bg-slate-50 px-4 py-3">
            <div className="flex items-center gap-3">
              <Avatar src={user.profilePicture} name={displayName} size={40} />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <p className="truncate text-sm font-semibold text-slate-900">{displayName}</p>
                  {isGuest && (
                    <span className="shrink-0 rounded-full border border-[var(--accent-border)] bg-[var(--accent-soft)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--accent)]">
                      Guest Demo
                    </span>
                  )}
                </div>
                <p className="truncate text-xs text-slate-600">{user.email}</p>
              </div>
            </div>
          </div>

          <div className="py-1">
            <button
              onClick={() => goTo('/profile')}
              className="flex w-full items-center gap-3 px-4 py-2.5 text-left text-sm text-slate-700 transition-colors hover:bg-slate-50"
            >
              <User className="h-4 w-4 text-slate-500" strokeWidth={1.75} />
              My Profile
            </button>

            <button
              onClick={() => goTo('/orders')}
              className="flex w-full items-center gap-3 px-4 py-2.5 text-left text-sm text-slate-700 transition-colors hover:bg-slate-50"
            >
              <Package className="h-4 w-4 text-slate-500" strokeWidth={1.75} />
              My Orders
            </button>

            <div className="my-1 border-t border-slate-200" />

            <button
              onClick={handleLogout}
              className="flex w-full items-center gap-3 px-4 py-2.5 text-left text-sm text-red-600 transition-colors hover:bg-red-50"
            >
              <LogOut className="h-4 w-4" strokeWidth={1.75} />
              Logout
            </button>
          </div>
        </div>
      )}
    </div>
  );
}