'use client';

import { useEffect, useRef, useState } from 'react';
import { Bike, CheckCircle2, Package, PartyPopper } from 'lucide-react';

interface DeliveryTimerProps {
  orderCreatedAt: string;
  deliveryMinutes?: number;
  onDelivered?: () => void;
}

export function DeliveryTimer({ orderCreatedAt, deliveryMinutes = 5, onDelivered }: DeliveryTimerProps) {
  const [timeLeft, setTimeLeft] = useState<number>(0);
  const [status, setStatus] = useState<'processing' | 'in-transit' | 'delivered'>('processing');
  const [showCelebration, setShowCelebration] = useState(false);

  const hasDeliveredRef = useRef(false);
  const onDeliveredRef = useRef(onDelivered);
  const celebrationTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    onDeliveredRef.current = onDelivered;
  }, [onDelivered]);

  useEffect(() => {
    hasDeliveredRef.current = false;
    const deliveryTimeMs = deliveryMinutes * 60 * 1000;
    const orderTime = new Date(orderCreatedAt).getTime();
    const deliveryTime = orderTime + deliveryTimeMs;
    let interval: ReturnType<typeof setInterval> | null = null;

    const finish = () => {
      setTimeLeft(0);
      setStatus('delivered');
      if (interval) {
        clearInterval(interval);
        interval = null;
      }
      if (!hasDeliveredRef.current) {
        hasDeliveredRef.current = true;
        onDeliveredRef.current?.();
        setShowCelebration(true);
        celebrationTimerRef.current = setTimeout(() => {
          setShowCelebration(false);
        }, 3000);
      }
    };

    const updateTimer = () => {
      const now = Date.now();
      const remaining = deliveryTime - now;

      if (remaining <= 0 || !Number.isFinite(remaining)) {
        finish();
        return;
      }

      setTimeLeft(remaining);

      const elapsedMinutes = (now - orderTime) / 60000;
      if (elapsedMinutes < 1) {
        setStatus('processing');
      } else if (elapsedMinutes < deliveryMinutes) {
        setStatus('in-transit');
      }
    };

    updateTimer();
    if (!hasDeliveredRef.current) {
      interval = setInterval(updateTimer, 1000);
    }

    return () => {
      if (interval) clearInterval(interval);
      if (celebrationTimerRef.current) {
        clearTimeout(celebrationTimerRef.current);
        celebrationTimerRef.current = null;
      }
    };
  }, [orderCreatedAt, deliveryMinutes]);

  const minutes = Math.floor(timeLeft / 60000);
  const seconds = Math.floor((timeLeft % 60000) / 1000);
  const durationMs = deliveryMinutes * 60 * 1000;
  const rawProgress = durationMs > 0 ? ((durationMs - timeLeft) / durationMs) * 100 : 0;
  const progress = Math.min(100, Math.max(0, rawProgress));

  const statusConfig = {
    processing: {
      label: 'Packing your basket',
      icon: Package,
      description: 'Items are being picked and packed.',
    },
    'in-transit': {
      label: 'Out for delivery',
      icon: Bike,
      description: 'Your rider is on the way.',
    },
    delivered: {
      label: 'Delivered',
      icon: CheckCircle2,
      description: 'Your basket has arrived.',
    },
  };

  const currentStatus = statusConfig[status];
  const StatusIcon = currentStatus.icon;

  if (status === 'delivered') {
    return (
      <div className="relative overflow-hidden rounded-2xl border border-green-200 bg-green-50 p-5 text-center">
        {showCelebration && (
          <div className="pointer-events-none absolute right-4 top-4 text-green-600 animate-bounce" aria-hidden="true">
            <PartyPopper className="h-6 w-6" strokeWidth={1.75} />
          </div>
        )}
        <div className="mb-3 flex justify-center">
          <span className="inline-flex items-center rounded-full border border-green-200 bg-white px-2.5 py-0.5 text-[11px] font-semibold text-green-700">
            Simulated live tracker (Demo)
          </span>
        </div>
        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-green-100 text-green-700">
          <StatusIcon className="h-6 w-6" strokeWidth={1.75} />
        </div>
        <h3 className="mb-1 text-lg font-bold text-green-800">{currentStatus.label}</h3>
        <p className="text-sm font-medium text-green-700">{currentStatus.description}</p>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      {/* Status Header */}
      <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent)]">
            <StatusIcon className="h-5 w-5" strokeWidth={1.75} />
          </div>
          <div className="min-w-0">
            <h3 className="text-base font-bold text-slate-900">{currentStatus.label}</h3>
            <p className="text-xs text-slate-600 sm:text-sm">{currentStatus.description}</p>
          </div>
        </div>
        <span className="inline-flex shrink-0 items-center rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[11px] font-medium text-slate-600">
          Simulated live tracker (Demo)
        </span>
      </div>

      {/* Countdown Timer */}
      <div className="mb-4 text-center">
        <div className="flex items-center justify-center gap-2">
          <div>
            <div className="text-3xl font-bold tabular-nums text-slate-900 sm:text-4xl">
              {String(minutes).padStart(2, '0')}
            </div>
            <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">min</div>
          </div>
          <div className="pb-4 text-2xl font-bold text-slate-400">:</div>
          <div>
            <div className="text-3xl font-bold tabular-nums text-slate-900 sm:text-4xl">
              {String(seconds).padStart(2, '0')}
            </div>
            <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">sec</div>
          </div>
        </div>
        <p className="mt-1 text-xs font-medium text-slate-600">estimated arrival</p>
      </div>

      {/* Progress Bar */}
      <div className="relative h-2 overflow-hidden rounded-full bg-slate-100">
        <div
          className="absolute inset-y-0 left-0 rounded-full bg-[var(--accent)] transition-all duration-1000 ease-linear"
          style={{ width: `${progress}%` }}
        />
      </div>

      {/* Progress Stages */}
      <div className="mt-3 grid grid-cols-3 gap-1 text-[11px] sm:text-xs">
        <div className={`flex items-center justify-start gap-1 whitespace-nowrap ${progress >= 0 ? 'font-semibold text-[var(--accent)]' : 'text-slate-500'}`}>
          <Package className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
          <span>Placed</span>
        </div>
        <div className={`flex items-center justify-center gap-1 whitespace-nowrap ${progress >= 20 ? 'font-semibold text-[var(--accent)]' : 'text-slate-500'}`}>
          <Bike className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
          <span>En route</span>
        </div>
        <div className={`flex items-center justify-end gap-1 whitespace-nowrap ${progress >= 100 ? 'font-semibold text-green-700' : 'text-slate-500'}`}>
          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
          <span>Delivered</span>
        </div>
      </div>
    </div>
  );
}
