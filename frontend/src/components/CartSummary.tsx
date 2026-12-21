'use client';

import { CartLine } from '@/lib/types';
import { formatPrice } from '@/lib/format';
import { ProductImage } from './ProductImage';

interface CartSummaryProps {
  lines: CartLine[];
  total: number;
  currency: string;
  onInc: (productId: string) => void;
  onDec: (productId: string) => void;
  onRemove: (productId: string) => void;
}

/**
 * Cart_Summary with quantity controls. Lists each line item, lets the user
 * increase/decrease quantity or remove it, and shows the running total.
 */
export function CartSummary({ lines, total, currency, onInc, onDec, onRemove }: CartSummaryProps) {
  return (
    <div id="cart" className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
      <h3 className="mb-4 text-sm font-semibold text-slate-900 sm:text-base">
        Your Basket {lines.length > 0 && <span className="tabular-nums text-slate-500">({lines.length})</span>}
      </h3>

      {lines.length === 0 ? (
        <p className="py-6 text-center text-xs text-slate-600 sm:text-sm">
          Add items from the home screen to get started.
        </p>
      ) : (
        <ul className="divide-y divide-slate-100">
          {lines.map(({ product, quantity }) => (
            <li key={product.id} className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:gap-3">
              <div className="flex min-w-0 flex-1 items-center gap-2.5 sm:gap-3">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-slate-50">
                  <ProductImage
                    src={product.image}
                    alt={product.name}
                    category={product.component}
                    brand={product.brand}
                    className="h-full w-full object-contain"
                  />
                </div>

                <div className="min-w-0 flex-1">
                  <p className="line-clamp-2 text-xs font-medium leading-snug text-slate-800 sm:text-sm">
                    {product.name}
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-500 sm:text-xs">
                    {formatPrice(product.price, product.currency)} each
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => onRemove(product.id)}
                  className="shrink-0 p-1 text-base text-slate-500 transition hover:text-red-600 sm:hidden"
                  aria-label="Remove item"
                >
                  ✕
                </button>
              </div>

              <div className="flex items-center justify-between gap-2 pl-[58px] sm:justify-end sm:gap-3 sm:pl-0">
                <div className="flex items-center rounded-lg border border-slate-200 bg-white">
                  <button
                    type="button"
                    onClick={() => onDec(product.id)}
                    className="px-2.5 py-1 text-sm text-slate-600 transition hover:bg-slate-100"
                    aria-label="Decrease quantity"
                  >
                    −
                  </button>
                  <span className="w-6 text-center text-xs font-medium tabular-nums sm:text-sm">{quantity}</span>
                  <button
                    type="button"
                    onClick={() => onInc(product.id)}
                    className="px-2.5 py-1 text-sm text-slate-600 transition hover:bg-slate-100"
                    aria-label="Increase quantity"
                  >
                    +
                  </button>
                </div>

                <span className="w-20 shrink-0 text-right text-xs font-semibold tabular-nums text-slate-900 sm:text-sm">
                  {formatPrice(product.price * quantity, product.currency)}
                </span>

                <button
                  type="button"
                  onClick={() => onRemove(product.id)}
                  className="hidden shrink-0 p-1 text-lg text-slate-500 transition hover:text-red-600 sm:inline-flex"
                  aria-label="Remove item"
                >
                  ✕
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <div className="mt-4 flex items-center justify-between border-t border-slate-200 pt-3">
        <span className="text-sm font-semibold text-slate-800 sm:text-base">Total</span>
        <span className="text-base font-bold tabular-nums text-slate-900 sm:text-lg">{formatPrice(total, currency)}</span>
      </div>
    </div>
  );
}
