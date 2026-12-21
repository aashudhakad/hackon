'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import { api, ApiError } from '@/lib/api';
import { useCart } from '@/lib/cart';
import { shortProductName, useToast } from '@/lib/toast';
import { Mode, ModeToggle } from '@/components/ModeToggle';
import { TierBaskets } from '@/components/TierBaskets';
import { CategoryGrid } from '@/components/CategoryGrid';
import { CrossSellStrip } from '@/components/CrossSellStrip';
import { AiStatusNotice } from '@/components/AiStatusNotice';
import { BoltIcon } from '@/components/icons';
import { formatPrice } from '@/lib/format';
import { CategoryRow, Product, TierName } from '@/lib/types';

type SortOption = 'recommended' | 'price_asc' | 'rating_desc';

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
  const [filterQuery, setFilterQuery] = useState('');
  const [inCartOnly, setInCartOnly] = useState(false);
  const [topRatedOnly, setTopRatedOnly] = useState(false);
  const [sortBy, setSortBy] = useState<SortOption>('recommended');
  const { showToast } = useToast();

  const hasActiveFilters =
    filterQuery.trim().length > 0 || inCartOnly || topRatedOnly || sortBy !== 'recommended';

  const resetFilters = useCallback(() => {
    setFilterQuery('');
    setInCartOnly(false);
    setTopRatedOnly(false);
    setSortBy('recommended');
  }, []);

  const filteredRows: CategoryRow[] = useMemo(() => {
    const q = filterQuery.trim().toLowerCase();
    const inCartIds = new Set(cart.map((l) => l.product.id));

    return rows
      .map((row) => {
        let items = row.alternatives.filter((p) => {
          if (q && !`${p.name} ${p.brand} ${p.category}`.toLowerCase().includes(q)) return false;
          if (inCartOnly && !inCartIds.has(p.id)) return false;
          if (topRatedOnly && p.ratings < 4.2) return false;
          return true;
        });

        if (sortBy === 'price_asc') {
          items = items.slice().sort((a, b) => a.price - b.price);
        } else if (sortBy === 'rating_desc') {
          items = items
            .slice()
            .sort((a, b) => b.ratings - a.ratings || b.noOfRatings - a.noOfRatings);
        }

        return { ...row, alternatives: items };
      })
      .filter((row) => row.alternatives.length > 0);
  }, [rows, filterQuery, inCartOnly, topRatedOnly, sortBy, cart]);

  const handleAddWithToast = useCallback(
    (product: Product) => {
      addToCart(product);
      showToast({
        message: `Added ${shortProductName(product.name)}`,
        actionLabel: 'Undo',
        onAction: () => decrementItem(product.id),
      });
    },
    [addToCart, decrementItem, showToast],
  );

  const handleDecrementWithToast = useCallback(
    (productId: string) => {
      const line = cart.find((l) => l.product.id === productId);
      decrementItem(productId);
      if (line && line.quantity <= 1) {
        showToast({
          message: `Removed ${shortProductName(line.product.name)}`,
          actionLabel: 'Undo',
          onAction: () => addToCart(line.product),
        });
      }
    },
    [cart, decrementItem, addToCart, showToast],
  );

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
      if (!tiers || tier === flashTier) return;
      setFlashTier(tier);
      showToast({ message: `Switched to ${tier} basket` });
    },
    [tiers, flashTier, setFlashTier, showToast],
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
            onAdd={handleAddWithToast}
            onIncrement={incrementItem}
            onDecrement={handleDecrementWithToast}
            onRemove={removeItem}
          />
        ) : (
          <div className="space-y-4">
            {rows.length > 0 && (
              <div className="flex flex-col gap-2 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm sm:flex-row sm:items-center sm:justify-between">
                <div className="relative min-w-0 flex-1">
                  <Search
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                    strokeWidth={1.75}
                  />
                  <input
                    type="text"
                    value={filterQuery}
                    onChange={(e) => setFilterQuery(e.target.value)}
                    placeholder="Filter items or brands..."
                    aria-label="Filter items or brands"
                    className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-8 text-xs text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-[var(--accent)] focus:bg-white focus:ring-2 focus:ring-[var(--accent-ring)] sm:text-sm"
                  />
                  {filterQuery && (
                    <button
                      type="button"
                      onClick={() => setFilterQuery('')}
                      aria-label="Clear filter"
                      className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full p-0.5 text-slate-400 transition hover:text-slate-800"
                    >
                      <X className="h-3.5 w-3.5" strokeWidth={2} />
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    aria-pressed={inCartOnly}
                    onClick={() => setInCartOnly((v) => !v)}
                    className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition active:scale-[0.98] motion-reduce:transition-none ${
                      inCartOnly
                        ? 'border-[var(--accent)] bg-[var(--accent)] text-white'
                        : 'border-slate-200 bg-white text-slate-700 hover:border-[var(--accent-border)]'
                    }`}
                  >
                    In cart only
                  </button>
                  <button
                    type="button"
                    aria-pressed={topRatedOnly}
                    onClick={() => setTopRatedOnly((v) => !v)}
                    className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition active:scale-[0.98] motion-reduce:transition-none ${
                      topRatedOnly
                        ? 'border-[var(--accent)] bg-[var(--accent)] text-white'
                        : 'border-slate-200 bg-white text-slate-700 hover:border-[var(--accent-border)]'
                    }`}
                  >
                    4.2+ rated
                  </button>
                  <label className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-600">
                    <SlidersHorizontal className="h-3.5 w-3.5 shrink-0 text-slate-500" strokeWidth={1.75} />
                    <select
                      value={sortBy}
                      onChange={(e) => setSortBy(e.target.value as SortOption)}
                      aria-label="Sort items"
                      className="bg-transparent text-xs font-semibold text-slate-800 outline-none"
                    >
                      <option value="recommended">Recommended</option>
                      <option value="price_asc">Price: Low to High</option>
                      <option value="rating_desc">Rating: High to Low</option>
                    </select>
                  </label>
                </div>
              </div>
            )}

            {rows.length > 0 && filteredRows.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
                <p className="text-sm font-semibold text-slate-800">No items match your filters.</p>
                <p className="mt-1 text-xs text-slate-500">Try clearing your search or toggling off a filter.</p>
                <button
                  type="button"
                  onClick={resetFilters}
                  className="mt-4 rounded-xl bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[var(--accent-hover)] active:scale-[0.98] motion-reduce:transition-none"
                >
                  Reset filters
                </button>
              </div>
            ) : (
              <CategoryGrid
                rows={hasActiveFilters ? filteredRows : rows}
                cart={cart}
                onAdd={handleAddWithToast}
                onIncrement={incrementItem}
                onDecrement={handleDecrementWithToast}
              />
            )}
          </div>
        )}

        <CrossSellStrip 
          products={crossSell} 
          cart={cart}
          onAdd={handleAddWithToast}
          onIncrement={incrementItem}
          onDecrement={handleDecrementWithToast}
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