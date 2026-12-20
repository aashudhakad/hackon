'use client';

import { useState, useCallback, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { api, ApiError } from '@/lib/api';
import { useCart } from '@/lib/cart';
import { useAuth } from '@/lib/auth';
import { ProtectedRoute } from '@/components/ProtectedRoute';
import { PaymentModal } from '@/components/PaymentModal';
import { ProductImage } from '@/components/ProductImage';
import { toCheckoutItems } from '@/lib/bundle';
import { formatPrice } from '@/lib/format';
import { PaymentMethod } from '@/lib/types';

function CheckoutPageContent() {
  const router = useRouter();
  const { user } = useAuth();
  const { cart, total, count, currency, isHydrated, resetCart } = useCart();

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false); // Success flag to prevent race condition redirect

  const confirmPayment = useCallback(
    async (method: PaymentMethod) => {
      if (cart.length === 0) {
        setError('Your cart is empty');
        return;
      }
      
      setSubmitting(true);
      setError(null);
      
      try {
        const { order } = await api.checkout(toCheckoutItems(cart), method.label);
        
        // Fix: Set success to true BEFORE clearing the cart so the useEffect doesn't kick us out
        setIsSuccess(true); 
        resetCart();
        
        router.push(`/orders/${order.id}`);
      } catch (err) {
        setError(err instanceof ApiError ? err.message : 'Order was not placed.');
      } finally {
        setSubmitting(false);
      }
    },
    [cart, resetCart, router],
  );

  // Redirect if cart is empty (only after hydration AND if an order wasn't just successfully placed)
  useEffect(() => {
    if (isHydrated && cart.length === 0 && !isSuccess) {
      router.push('/cart');
    }
  }, [isHydrated, cart.length, router, isSuccess]);

  // Show loading while cart state hydrates from localStorage
  if (!isHydrated) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="h-10 w-10 animate-spin rounded-full border-4 border-gray-200 border-t-[var(--accent)]" />
          <span className="text-sm text-gray-600">Loading…</span>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen overflow-x-clip bg-[#F8F9FA]">
      <div className="mx-auto max-w-5xl px-3 py-6 sm:px-6 sm:py-8">
        <div className="mb-4 sm:mb-6">
          <button
            onClick={() => router.push('/cart')}
            className="flex items-center gap-1 text-xs font-medium text-slate-600 transition hover:text-slate-900 sm:text-sm"
          >
            ← Back to Basket
          </button>
        </div>

        <h1 className="mb-6 text-2xl font-bold text-slate-900 sm:mb-8 sm:text-3xl">Checkout</h1>

        {error && (
          <div className="mb-6 rounded-2xl border border-red-200 bg-red-50 p-3 text-sm text-red-700 sm:p-4">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3 lg:gap-8">
          {/* Order Details */}
          <div className="space-y-4 sm:space-y-6 lg:col-span-2">
            {/* Customer Info */}
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
              <h2 className="mb-3 text-base font-semibold text-slate-900 sm:mb-4 sm:text-lg">Customer Information</h2>
              <div className="space-y-3">
                <div>
                  <label className="text-xs font-medium text-slate-600 sm:text-sm">Email</label>
                  <p className="break-words text-sm text-slate-900 sm:text-base">{user?.email}</p>
                </div>
              </div>
            </div>

            {/* Order Items */}
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
              <h2 className="mb-3 text-base font-semibold text-slate-900 sm:mb-4 sm:text-lg">Order Items</h2>
              <div className="space-y-3 sm:space-y-4">
                {cart.map((line) => (
                  <div key={line.product.id} className="flex gap-3 sm:gap-4">
                    <div className="h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-slate-50 sm:h-20 sm:w-20">
                      <ProductImage
                        src={line.product.image}
                        alt={line.product.name}
                        category={line.product.component}
                        brand={line.product.brand}
                        className="h-full w-full object-cover"
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <h3 className="truncate text-sm font-medium text-slate-900 sm:text-base">{line.product.name}</h3>
                      <p className="text-xs text-slate-600 sm:text-sm">Quantity: {line.quantity}</p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="whitespace-nowrap text-xs font-semibold tabular-nums text-slate-900 sm:text-base">
                        {formatPrice(line.product.price * line.quantity, line.product.currency)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Order Summary */}
          <div className="lg:col-span-1">
            <div className="sticky top-20 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:top-24 sm:p-6">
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
                <div className="flex justify-between text-xs sm:text-sm">
                  <span className="text-slate-600">Tax</span>
                  <span className="font-medium tabular-nums text-slate-900">{formatPrice(0, currency)}</span>
                </div>
                <div className="flex justify-between border-t border-slate-200 pt-3">
                  <span className="text-sm font-semibold text-slate-900 sm:text-base">Total</span>
                  <span className="text-base font-bold tabular-nums text-slate-900 sm:text-lg">
                    {formatPrice(total, currency)}
                  </span>
                </div>
              </div>

              <button
                type="button"
                disabled={submitting || cart.length === 0}
                onClick={() => {
                  setError(null);
                  setShowPaymentModal(true);
                }}
                className="mb-3 w-full rounded-xl bg-[var(--accent)] px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[var(--accent-hover)] disabled:cursor-not-allowed disabled:opacity-50 sm:text-base"
              >
                Place Order
              </button>

              <p className="rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-600">
                Demo checkout: no real payment will be charged.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Payment Modal */}
      {showPaymentModal && (
        <PaymentModal
          total={total}
          currency={currency}
          submitting={submitting}
          onCancel={() => setShowPaymentModal(false)}
          onConfirm={confirmPayment}
        />
      )}
    </div>
  );
}

export default function CheckoutPage() {
  return (
    <ProtectedRoute redirectTo="/login?callbackUrl=/checkout">
      <CheckoutPageContent />
    </ProtectedRoute>
  );
}