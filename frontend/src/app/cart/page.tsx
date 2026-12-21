'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ShoppingBag } from 'lucide-react';
import { useCart } from '@/lib/cart';
import { useAuth } from '@/lib/auth';
import { shortProductName, useToast } from '@/lib/toast';
import { formatPrice } from '@/lib/format';
import { CartSummary } from '@/components/CartSummary';
import { Button } from '@/components/ui/Button';

export default function CartPage() {
  const router = useRouter();
  const { isAuthenticated } = useAuth();
  const { showToast } = useToast();
  const [confirmingClear, setConfirmingClear] = useState(false);
  const {
    cart,
    total,
    count,
    currency,
    setCart,
    addToCart,
    incrementItem,
    decrementItem,
    removeItem,
    resetCart,
  } = useCart();

  const handleDecrement = (productId: string) => {
    const line = cart.find((l) => l.product.id === productId);
    decrementItem(productId);
    if (line && line.quantity <= 1) {
      showToast({
        message: `Removed ${shortProductName(line.product.name)}`,
        actionLabel: 'Undo',
        onAction: () => addToCart(line.product),
      });
    }
  };

  const handleRemove = (productId: string) => {
    const line = cart.find((l) => l.product.id === productId);
    removeItem(productId);
    if (line) {
      const snapshot = line;
      showToast({
        message: `Removed ${shortProductName(line.product.name)}`,
        actionLabel: 'Undo',
        onAction: () => {
          setCart([
            ...cart.filter((l) => l.product.id !== snapshot.product.id),
            snapshot,
          ]);
        },
      });
    }
  };

  const handleClearBasket = () => {
    const snapshot = cart.map((l) => ({ ...l }));
    resetCart();
    setConfirmingClear(false);
    showToast({
      message: 'Basket cleared',
      actionLabel: 'Undo',
      onAction: () => setCart(snapshot),
    });
  };

  const handleCheckout = () => {
    if (!isAuthenticated) {
      router.push('/login?callbackUrl=/checkout');
      return;
    }
    router.push('/checkout');
  };

  const handleContinueShopping = () => {
    if (cart.length > 0) {
      router.push('/shop');
    } else {
      router.push('/');
    }
  };

  return (
    <div className="min-h-screen overflow-x-clip bg-[#F8F9FA]">
      <div className="mx-auto max-w-5xl px-3 py-6 sm:px-6 sm:py-8">
        <div className="mb-4 sm:mb-6">
          <button
            onClick={handleContinueShopping}
            className="flex items-center gap-1 text-xs font-medium text-slate-600 transition hover:text-slate-900 sm:text-sm"
          >
            ← Continue Shopping
          </button>
        </div>

        <h1 className="mb-6 text-2xl font-bold text-slate-900 sm:mb-8 sm:text-3xl">Your Basket</h1>

        {cart.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm sm:p-12">
            <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-slate-100 text-slate-500">
              <ShoppingBag className="h-8 w-8" strokeWidth={1.75} />
            </div>
            <h2 className="mb-2 text-lg font-semibold text-slate-900 sm:text-xl">Your basket is empty.</h2>
            <p className="mb-6 text-sm text-slate-600 sm:text-base">
              Add items from the home screen to get started.
            </p>
            <Button onClick={() => router.push('/')} size="lg">
              Start Shopping
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3 lg:gap-8">
            {/* Cart Items */}
            <div className="lg:col-span-2">
              <CartSummary
                lines={cart}
                total={total}
                currency={currency}
                onInc={incrementItem}
                onDec={handleDecrement}
                onRemove={handleRemove}
              />
            </div>

            {/* Order Summary */}
            <div className="lg:col-span-1">
              <div className="sticky top-20 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:top-24 sm:p-6">
                <h2 className="mb-4 text-base font-semibold text-slate-900 sm:text-lg">Order Summary</h2>

                <div className="mb-6 space-y-3">
                  <div className="flex justify-between text-xs sm:text-sm">
                    <span className="text-slate-600">Subtotal ({count} {count === 1 ? 'item' : 'items'})</span>
                    <span className="font-medium tabular-nums text-slate-900">{formatPrice(total, currency)}</span>
                  </div>
                  <div className="flex justify-between text-xs sm:text-sm">
                    <span className="text-slate-600">Delivery</span>
                    <span className="font-semibold text-[var(--accent)]">FREE</span>
                  </div>
                  <div className="flex justify-between border-t border-slate-200 pt-3">
                    <span className="text-sm font-semibold text-slate-900 sm:text-base">Total</span>
                    <span className="text-base font-bold tabular-nums text-slate-900 sm:text-lg">
                      {formatPrice(total, currency)}
                    </span>
                  </div>
                </div>

                <Button onClick={handleCheckout} fullWidth size="lg" className="mb-3">
                  Proceed to Checkout
                </Button>

                <Button onClick={handleContinueShopping} variant="secondary" fullWidth size="lg">
                  Continue Shopping
                </Button>

                {cart.length > 0 && (
                  confirmingClear ? (
                    <div className="mt-3 flex items-center justify-between gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2">
                      <span className="text-xs font-semibold text-red-700 sm:text-sm">Clear cart?</span>
                      <div className="flex shrink-0 items-center gap-2">
                        <button
                          type="button"
                          onClick={handleClearBasket}
                          className="rounded-lg bg-red-600 px-2.5 py-1 text-xs font-semibold text-white transition hover:bg-red-700"
                        >
                          Yes, clear
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmingClear(false)}
                          className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmingClear(true)}
                      className="mt-3 w-full text-xs font-medium text-red-600 transition hover:text-red-700 sm:text-sm"
                    >
                      Clear Basket
                    </button>
                  )
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
