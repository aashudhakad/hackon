'use client';

import { useParams, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { api, ApiError } from '@/lib/api';
import { ProtectedRoute } from '@/components/ProtectedRoute';
import { OrderConfirmation } from '@/components/OrderConfirmation';
import { Order } from '@/lib/types';

function OrderDetailsPageContent() {
  const params = useParams();
  const router = useRouter();
  const orderId = params.id as string;
  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    let redirectTimer: ReturnType<typeof setTimeout> | null = null;

    async function loadOrder() {
      try {
        const data = await api.getOrder(orderId);
        if (!cancelled) setOrder(data.order);
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof ApiError ? err.message : 'Failed to load order.');
          redirectTimer = setTimeout(() => router.push('/orders'), 2000);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    loadOrder();

    return () => {
      cancelled = true;
      if (redirectTimer) clearTimeout(redirectTimer);
    };
  }, [orderId, router]);

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="h-10 w-10 animate-spin rounded-full border-4 border-slate-200 border-t-[var(--accent)]" />
          <span className="text-sm text-slate-600">Loading order...</span>
        </div>
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center px-4">
        <div className="text-center">
          <p className="mb-4 text-sm text-red-600 sm:text-base">{error || 'Order not found'}</p>
          <button
            type="button"
            onClick={() => router.push('/orders')}
            className="text-sm font-semibold text-[var(--accent)] underline hover:text-[var(--accent-hover)]"
          >
            Back to Orders
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F8F9FA]">
      <div className="mx-auto max-w-5xl px-3 pt-6 sm:px-6">
        <button
          type="button"
          onClick={() => router.push('/orders')}
          className="flex items-center gap-2 text-sm font-medium text-slate-600 transition hover:text-slate-900"
        >
          <ArrowLeft className="h-4 w-4" strokeWidth={1.75} />
          <span>Back to Orders</span>
        </button>
      </div>

      <OrderConfirmation order={order} onDone={() => router.push('/')} />
    </div>
  );
}

export default function OrderDetailsPage() {
  return (
    <ProtectedRoute>
      <OrderDetailsPageContent />
    </ProtectedRoute>
  );
}
