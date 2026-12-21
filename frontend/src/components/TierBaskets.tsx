'use client';

import { Zap, ShoppingBag, Trash2 } from 'lucide-react';
import { BasketTier, CartLine, Product, TierName, TIER_NAMES } from '@/lib/types';
import { formatPrice } from '@/lib/format';
import { ProductCard } from './ProductCard';

interface TierBasketsProps {
  tiers: Record<TierName, BasketTier>;
  activeTier: TierName;
  cart: CartLine[];
  onSelectTier: (tier: TierName) => void;
  onAdd: (product: Product) => void;
  onIncrement: (productId: string) => void;
  onDecrement: (productId: string) => void;
  onRemove: (productId: string) => void;
}

function computeMrpSavings(items: Product[]): number {
  const raw = items.reduce((sum, item) => {
    if (item.actualPrice && item.actualPrice > item.price) {
      return sum + (item.actualPrice - item.price);
    }
    return sum;
  }, 0);
  return Math.round(raw);
}

export function TierBaskets({
  tiers,
  activeTier,
  cart,
  onSelectTier,
  onAdd,
  onIncrement,
  onDecrement,
  onRemove,
}: TierBasketsProps) {
  const tier = tiers[activeTier];
  const items = tier?.items ?? [];
  const currency = items[0]?.currency ?? 'INR';
  const budgetTotal = tiers.Budget?.total ?? 0;
  const activeSavings = computeMrpSavings(items);

  const getQuantity = (productId: string): number =>
    cart.find((line) => line.product.id === productId)?.quantity ?? 0;

  const tierItemIds = new Set(items.map((p) => p.id));
  const hasAddedExtras = cart.some((line) => !tierItemIds.has(line.product.id));
  const cartTotal = cart.reduce((sum, line) => sum + line.product.price * line.quantity, 0);
  const itemsInCartCount = items.filter((p) => getQuantity(p.id) > 0).length;

  const handleAddFullBundle = () => {
    items.forEach((product) => {
      if (getQuantity(product.id) === 0) {
        onAdd(product);
      }
    });
  };

  const handleRemoveFullBundle = () => {
    items.forEach((product) => {
      if (getQuantity(product.id) > 0) {
        onRemove(product.id);
      }
    });
  };

  return (
    <section className="rounded-2xl border border-flash-200 bg-white p-4 shadow-sm sm:p-5">
      <div className="mb-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div className="flex items-center gap-2">
          <Zap className="flash-bolt h-5 w-5 text-flash-600" fill="currentColor" strokeWidth={1.75} />
          <h2 className="text-sm font-bold text-slate-900 sm:text-base">
            Choose a Ready Basket
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {itemsInCartCount > 0 && (
            <button
              type="button"
              onClick={handleRemoveFullBundle}
              className="flex items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-600 transition hover:bg-red-100"
            >
              <Trash2 size={14} strokeWidth={1.75} />
              Clear Basket
            </button>
          )}

          {items.length > 0 && itemsInCartCount < items.length && (
            <button
              type="button"
              onClick={handleAddFullBundle}
              className="flex items-center gap-1.5 rounded-xl bg-flash-50 px-3 py-1.5 text-xs font-semibold text-flash-700 transition hover:bg-flash-100"
            >
              <ShoppingBag size={14} strokeWidth={1.75} />
              Add Missing
            </button>
          )}
        </div>
      </div>

      {/* Tier selector */}
      {activeSavings > 0 && (
        <div className="mb-3 inline-flex items-center gap-1.5 rounded-full border border-flash-200 bg-flash-50 px-3 py-1 text-xs font-semibold tabular-nums text-flash-700">
          You save {formatPrice(activeSavings, currency)} vs MRP on this basket
        </div>
      )}

      <div className="grid grid-cols-3 gap-2">
        {TIER_NAMES.map((name) => {
          const isActive = name === activeTier;
          const tierItems = tiers[name]?.items ?? [];
          const total = tiers[name]?.total ?? 0;
          const cur = tierItems[0]?.currency ?? 'INR';
          const savings = computeMrpSavings(tierItems);
          const deltaVsBudget = Math.round(total - budgetTotal);
          const deltaLabel =
            name === 'Budget'
              ? total > 0
                ? 'Lowest price'
                : null
              : budgetTotal > 0 && deltaVsBudget > 0
                ? `+${formatPrice(deltaVsBudget, cur)} vs Budget`
                : null;

          return (
            <button
              key={name}
              type="button"
              onClick={() => onSelectTier(name)}
              className={`flex min-h-[4.5rem] flex-col items-center justify-center rounded-xl border p-2 text-center transition-all duration-200 active:scale-[0.98] motion-reduce:transition-none ${
                isActive
                  ? 'border-flash-600 bg-flash-600 text-white shadow-sm'
                  : 'border-slate-200 bg-white text-slate-700 hover:border-flash-300'
              }`}
            >
              <span className="text-xs font-bold sm:text-sm">{name}</span>
              <span className={`mt-0.5 text-xs font-semibold tabular-nums sm:text-sm ${isActive ? 'text-white' : 'text-slate-900'}`}>
                {formatPrice(total, cur)}
              </span>
              {savings > 0 && (
                <span
                  className={`mt-1 rounded-full px-1.5 py-0.5 text-[10px] font-semibold tabular-nums leading-none ${
                    isActive ? 'bg-white/20 text-white' : 'bg-flash-50 text-flash-700'
                  }`}
                >
                  Save {formatPrice(savings, cur)}
                </span>
              )}
              {deltaLabel && (
                <span
                  className={`mt-0.5 text-[10px] leading-tight tabular-nums ${
                    isActive ? 'text-flash-50' : 'text-slate-500'
                  }`}
                >
                  {deltaLabel}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Items */}
      <ul className="mt-4 space-y-2">
        {items.map((p) => (
          <ProductCard
            key={p.id}
            product={p}
            quantity={getQuantity(p.id)}
            onAdd={onAdd}
            onIncrement={onIncrement}
            onDecrement={onDecrement}
            layout="row"
            tone="flash"
          />
        ))}
        {items.length === 0 && (
          <li className="py-6 text-center text-sm text-slate-600">No items available for this basket.</li>
        )}
      </ul>

      <div className="mt-4 flex items-center justify-between border-t border-slate-200 pt-3">
        <div>
          <span className="block text-sm font-semibold text-slate-700">Basket Total</span>
          {hasAddedExtras && (
            <span className="block text-[11px] font-medium text-slate-500">Includes added extras</span>
          )}
        </div>
        <span className="text-lg font-bold tabular-nums text-flash-600">{formatPrice(cartTotal, currency)}</span>
      </div>
    </section>
  );
}
