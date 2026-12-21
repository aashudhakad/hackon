'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Package } from 'lucide-react';
import { api, ApiError } from '@/lib/api';
import { formatPrice } from '@/lib/format';
import { ProtectedRoute } from '@/components/ProtectedRoute';
import { OrderStatusBadge } from '@/components/OrderStatusBadge';
import { DeliveryTimer } from '@/components/DeliveryTimer';
import { Order, OrderStatus } from '@/lib/types';

const DELIVERY_MINUTES = 5;

function OrdersPageContent() {
  const router = useRouter();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    setNow(Date.now());
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function loadOrders() {
      try {
        const data = await api.getOrders();
        if (!cancelled) setOrders(data.orders);
      } catch (err) {
        if (!cancelled) setError(err instanceof ApiError ? err.message : 'Failed to load orders.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    loadOrders();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (now === null || orders.length === 0) return;
    const hasActiveOrder = orders.some((order) => {
      if (order.status === 'failed' || order.status === 'delivered') return false;
      const elapsed = now - new Date(order.createdAt).getTime();
      return elapsed < DELIVERY_MINUTES * 60 * 1000;
    });
    if (!hasActiveOrder) return;

    const timer = setInterval(() => setNow(Date.now()), 15_000);
    return () => clearInterval(timer);
  }, [now, orders]);

  const isRecentOrder = (order: Order) => {
    if (now === null || order.status === 'failed' || order.status === 'delivered') return false;
    const orderTime = new Date(order.createdAt).getTime();
    return now - orderTime < DELIVERY_MINUTES * 60 * 1000;
  };

  // Sync badge status with the simulated 5-minute demo delivery window until backend updates order status.
  const getDisplayStatus = (order: Order): OrderStatus => {
    if (now === null || order.status === 'failed' || order.status === 'delivered') {
      return order.status;
    }
    const orderTime = new Date(order.createdAt).getTime();
    const elapsedMinutes = (now - orderTime) / 60000;
    if (elapsedMinutes >= DELIVERY_MINUTES) return 'delivered';
    if (elapsedMinutes >= 1) return 'in-transit';
    return 'processing';
  };

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="h-10 w-10 animate-spin rounded-full border-4 border-slate-200 border-t-[var(--accent)]" />
          <span className="text-sm text-slate-600">Loading orders...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F8F9FA]">
      <div className="mx-auto max-w-5xl px-3 py-6 sm:px-6 sm:py-8">
        <h1 className="mb-6 text-2xl font-bold text-slate-900 sm:mb-8 sm:text-3xl">My Orders</h1>

        {error && (
          <div role="alert" className="mb-6 rounded-2xl border border-red-200 bg-red-50 p-3 text-sm text-red-700 sm:p-4">
            {error}
          </div>
        )}

        {orders.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm sm:p-12">
            <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-slate-100 text-slate-500">
              <Package className="h-8 w-8" strokeWidth={1.75} />
            </div>
            <h2 className="mb-2 text-lg font-semibold text-slate-900 sm:text-xl">No orders yet.</h2>
            <p className="mb-6 text-sm text-slate-600 sm:text-base">
              Your past baskets will appear here.
            </p>
            <button
              type="button"
              onClick={() => router.push('/')}
              className="inline-flex items-center rounded-xl bg-[var(--accent)] px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[var(--accent-hover)] sm:text-base"
            >
              Start Shopping
            </button>
          </div>
        ) : (
          <div className="space-y-4 sm:space-y-5">
            {orders.map((order) => (
              <div
                key={order.id}
                className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:shadow-card"
              >
                <div
                  className="cursor-pointer p-4 sm:p-6"
                  onClick={() => router.push(`/orders/${order.id}`)}
                >
                  <div className="mb-3 flex flex-col gap-3 sm:mb-4 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <h3 className="text-sm font-semibold text-slate-900 sm:text-base">
                        Order #{order.id.slice(0, 8)}
                      </h3>
                      <p className="mt-1 text-xs text-slate-600 sm:text-sm">
                        {now !== null
                          ? `${new Date(order.createdAt).toLocaleDateString()} at ${new Date(order.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
                          : order.createdAt.slice(0, 10)}
                      </p>
                    </div>
                    <div className="flex items-center justify-between sm:flex-col sm:items-end sm:gap-1.5">
                      <p className="text-base font-bold tabular-nums text-slate-900 sm:text-lg">
                        {formatPrice(order.total, order.currency || 'INR')}
                      </p>
                      <OrderStatusBadge status={getDisplayStatus(order)} />
                    </div>
                  </div>

                  <div className="text-xs text-slate-600 sm:text-sm">
                    {order.items?.length || 0} {(order.items?.length || 0) === 1 ? 'item' : 'items'}
                    {order.paymentMethod && <span className="hidden sm:inline"> · {order.paymentMethod}</span>}
                  </div>
                </div>

                {isRecentOrder(order) && (
                  <div className="px-4 pb-4 sm:px-6 sm:pb-6">
                    <DeliveryTimer
                      orderCreatedAt={order.createdAt}
                      deliveryMinutes={DELIVERY_MINUTES}
                      onDelivered={() => setNow(Date.now())}
                    />
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export default function OrdersPage() {
  return (
    <ProtectedRoute>
      <OrdersPageContent />
    </ProtectedRoute>
  );
}
