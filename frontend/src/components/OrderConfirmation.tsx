'use client';

import { Check } from 'lucide-react';
import { Order, Product } from '@/lib/types';
import { formatPrice } from '@/lib/format';
import { DeliveryTimer } from './DeliveryTimer';
import { ProductImage } from './ProductImage';
import { useRouter } from 'next/navigation';

interface OrderConfirmationProps {
  order: Order;
  onDone: () => void;
}

/** Order confirmation: shows ordered items, quantities, payment method, and total. */
export function OrderConfirmation({ order, onDone }: OrderConfirmationProps) {
  const router = useRouter();
  const currency = order.items[0]?.currency ?? 'INR';

  return (
    <div className="mx-auto max-w-md px-4 py-10 sm:py-14">
      <div className="mb-6 text-center">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-green-100 text-green-700">
          <Check className="h-7 w-7" strokeWidth={2.5} />
        </div>
        <h2 className="text-2xl font-bold text-slate-900">Order confirmed</h2>
        <p className="mt-1 text-sm tabular-nums text-slate-600">Order #{order.id.slice(0, 8)}</p>
      </div>

      {/* Delivery Timer */}
      <div className="mb-6">
        <DeliveryTimer orderCreatedAt={order.createdAt} deliveryMinutes={5} />
      </div>

      {/* Order Details */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        {order.paymentMethod && (
          <p className="mb-4 text-center text-sm text-slate-600">
            Paid with <span className="font-semibold text-slate-900">{order.paymentMethod}</span>
          </p>
        )}

        <ul className="space-y-3 text-left">
          {order.items.map((p, i) => {
            const qty = (p as Product & { quantity?: number }).quantity ?? 1;
            return (
              <li
                key={`${p.id}-${i}`}
                className="flex items-center justify-between gap-3 border-b border-slate-100 pb-3 text-sm last:border-0"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <div className="h-12 w-12 shrink-0 overflow-hidden rounded-xl bg-slate-50">
                    <ProductImage
                      src={p.image}
                      alt={p.name}
                      category={p.component}
                      brand={p.brand}
                      className="h-full w-full object-contain"
                    />
                  </div>
                  <div className="min-w-0">
                    <span className="block line-clamp-2 font-medium text-slate-900">{p.name}</span>
                    {qty > 1 && <span className="text-xs text-slate-600">Qty: {qty}</span>}
                  </div>
                </div>
                <span className="shrink-0 whitespace-nowrap font-semibold tabular-nums text-slate-900">
                  {formatPrice(p.price * qty, p.currency)}
                </span>
              </li>
            );
          })}
        </ul>

        <div className="mt-4 flex justify-between border-t border-slate-200 pt-4 text-lg font-bold text-slate-900">
          <span>Total</span>
          <span className="tabular-nums">{formatPrice(order.total, currency)}</span>
        </div>
      </div>

      <div className="mt-6 flex flex-col gap-3">
        <button
          type="button"
          onClick={() => router.push('/orders')}
          className="rounded-xl bg-[var(--accent)] px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[var(--accent-hover)] sm:text-base"
        >
          View All Orders
        </button>
        <button
          type="button"
          onClick={onDone}
          className="rounded-xl border border-slate-200 bg-white px-6 py-3 text-sm font-semibold text-slate-800 shadow-sm transition hover:bg-slate-50 sm:text-base"
        >
          Shop Again
        </button>
      </div>
    </div>
  );
}
