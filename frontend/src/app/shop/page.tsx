'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { api, ApiError } from '@/lib/api';
import { useCart } from '@/lib/cart';
import { Mode, ModeToggle } from '@/components/ModeToggle';
import { TierBaskets } from '@/components/TierBaskets';
import { CategoryGrid } from '@/components/CategoryGrid';
import { CrossSellStrip } from '@/components/CrossSellStrip';
import { AiStatusNotice } from '@/components/AiStatusNotice';
import { BoltIcon } from '@/components/icons';
import { formatPrice } from '@/lib/format';
import { TierName } from '@/lib/types';

export default function ShopPage() {
  const router = useRouter();
  const {
    cart,
    mode,
    setMode,
    submittedIntent,
    categories,
    rows,
    tiers,
    flashTier,
    setFlashTier,
    crossSell,
    unfulfilled,
    aiMeta,
    count,
    total,
    currency,
    isHydrated,
    addToCart,
    incrementItem,
    decrementItem,
    removeItem,
    setRows,
    setTiers,
    setCrossSell,
    setUnfulfilled,
    setAiMeta,
  } = useCart();

  const [loadingMsg, setLoadingMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Redirect if no shopping data once cart hydration completes.
  useEffect(() => {
    if (isHydrated && !submittedIntent && !categories.length) {
      router.push('/');
    }
  }, [isHydrated, submittedIntent, categories, router]);

  const switchModeShopping = useCallback(
    async (next: Mode) => {
      if (next === mode) return;
      setError(null);

      if (next === 'flash') {
        if (!tiers && categories.length > 0) {
          setLoadingMsg('Building baskets...');
          try {
            const r = await api.flashMode({ categories });
            setTiers(r.tiers);
            if (Array.isArray(r.crossSell)) setCrossSell(r.crossSell);
            if (Array.isArray(r.unfulfilledComponents)) setUnfulfilled(r.unfulfilledComponents);
            if (r.aiMeta) setAiMeta(r.aiMeta);
          } catch (err) {
            setError(err instanceof ApiError ? err.message : 'Could not build baskets.');
            setLoadingMsg(null);
            return;
          } finally {
            setLoadingMsg(null);
          }
        }
      } else if (rows.length === 0 && categories.length > 0) {
        setLoadingMsg('Loading categories...');
        try {
          const r = await api.quickMode({ categories });
          setRows(r.rows);
          if (Array.isArray(r.crossSell)) setCrossSell(r.crossSell);
          if (Array.isArray(r.unfulfilledComponents)) setUnfulfilled(r.unfulfilledComponents);
          if (r.aiMeta) setAiMeta(r.aiMeta);
        } catch (err) {
          setError(err instanceof ApiError ? err.message : 'Could not load categories.');
          setLoadingMsg(null);
          return;
        } finally {
          setLoadingMsg(null);
        }
      }
      setMode(next);
    },
    [mode, tiers, rows, categories, setMode, setTiers, setRows, setCrossSell, setUnfulfilled, setAiMeta],
  );

  const handleSelectTier = useCallback(
    (tier: TierName) => {
      if (!tiers) return;
      setFlashTier(tier);
    },
    [tiers, setFlashTier],
  );

  if (!isHydrated) {
    return (
      <div className="mx-auto max-w-5xl space-y-4 px-3 pb-16 pt-6 sm:px-6">
        <div className="h-9 w-40 animate-pulse rounded-full bg-slate-200" />
        <div className="h-44 animate-pulse rounded-2xl bg-slate-200" />
        <div className="h-44 animate-pulse rounded-2xl bg-slate-200" />
      </div>
    );
  }

  return (
    <div className="relative overflow-x-clip">
      {error && (
        <div className="sticky top-14 z-30 mx-auto max-w-5xl px-3 sm:top-16 sm:px-6">
          <div className="mt-3 flex flex-col gap-2 rounded-2xl border border-red-200 bg-red-50 px-3 py-3 text-sm text-red-700 sm:flex-row sm:items-center sm:justify-between sm:px-4">
            <span className="min-w-0 break-words">{error}</span>
            <button onClick={() => setError(null)} className="self-end whitespace-nowrap text-xs font-medium underline sm:ml-3 sm:self-auto sm:text-sm">
              Dismiss
            </button>
          </div>
        </div>
      )}

      {loadingMsg && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-white/80 backdrop-blur-sm">
          <div className="flex flex-col items-center gap-3 px-4">
            {mode === 'flash' ? (
              <BoltIcon className="flash-bolt h-10 w-10 text-flash-600 sm:h-12 sm:w-12" />
            ) : (
              <span className="h-8 w-8 animate-spin rounded-full border-4 border-slate-200 border-t-[var(--accent)] sm:h-10 sm:w-10" />
            )}
            <span className="text-center text-xs font-medium text-slate-600 sm:text-sm">{loadingMsg}</span>
          </div>
        </div>
      )}

      <div className={`mx-auto max-w-5xl space-y-5 px-3 pt-4 sm:px-6 sm:pt-6 ${count > 0 ? 'pb-28' : 'pb-12'}`}>
        <div className="flex flex-wrap items-center justify-between gap-2 sm:gap-3">
          <button onClick={() => router.push('/')} className="text-xs font-medium text-slate-600 transition hover:text-slate-900 sm:text-sm">
            ← New search
          </button>
          <ModeToggle mode={mode} onChange={switchModeShopping} />
        </div>

        {aiMeta?.fallbackUsed && (
          <AiStatusNotice aiMeta={aiMeta} onDismiss={() => setAiMeta(null)} />
        )}

        {unfulfilled.length > 0 && (
          <p className="break-words rounded-2xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-800 sm:text-sm">
            Not currently in stock: {unfulfilled.map((u) => u.replace(/_/g, ' ')).join(', ')}
          </p>
        )}

        {mode === 'flash' && tiers ? (
          <TierBaskets 
            tiers={tiers} 
            activeTier={flashTier} 
            cart={cart}
            onSelectTier={handleSelectTier}
            onAdd={addToCart}
            onIncrement={incrementItem}
            onDecrement={decrementItem}
            onRemove={removeItem} // ✅ ADDED: Pass onRemove to TierBaskets
          />
        ) : (
          <div>
            <CategoryGrid 
              rows={rows} 
              cart={cart} 
              onAdd={addToCart}
              onIncrement={incrementItem}
              onDecrement={decrementItem}
            />
          </div>
        )}

        <CrossSellStrip 
          products={crossSell} 
          cart={cart}
          onAdd={addToCart}
          onIncrement={incrementItem}
          onDecrement={decrementItem}
        />

        {/* Cart Summary Bar */}
        {count > 0 && (
          <div
            className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 shadow-card-hover backdrop-blur-md"
            style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
          >
            <div className="mx-auto max-w-5xl px-3 py-3 sm:px-6 sm:py-3.5">
              <div className="flex items-center justify-between gap-2 sm:gap-3">
                <div className="min-w-0">
                  <p className="text-[11px] font-medium text-slate-600 sm:text-xs">
                    {count} {count === 1 ? 'item' : 'items'}
                  </p>
                  <p className="truncate text-sm font-bold tabular-nums text-slate-900 sm:text-lg">
                    {formatPrice(total, currency)}
                  </p>
                </div>
                <div className="flex shrink-0 gap-1.5 sm:gap-2.5">
                  <button
                    onClick={() => router.push('/cart')}
                    className="whitespace-nowrap rounded-xl bg-slate-100 px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-200 sm:px-5 sm:py-2.5 sm:text-sm"
                  >
                    View Cart
                  </button>
                  <button
                    onClick={() => router.push('/checkout')}
                    className="whitespace-nowrap rounded-xl bg-[var(--accent)] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[var(--accent-hover)] sm:px-5 sm:py-2.5 sm:text-sm"
                  >
                    Checkout
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}