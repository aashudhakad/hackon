'use client';

import { useEffect, useState } from 'react';
import { PaymentMethod } from '@/lib/types';
import { formatPrice } from '@/lib/format';

const METHODS: PaymentMethod[] = [
  { id: 'amazon-pay-wallet', label: 'ClickOn Wallet', hint: 'Pay using your wallet balance' },
  { id: 'amazon-pay-upi', label: 'UPI (GPay, PhonePe, Paytm)', hint: 'Instant UPI transfer' },
  { id: 'card', label: 'Credit / Debit Card', hint: 'Visa, Mastercard, RuPay' },
  { id: 'cod', label: 'Cash on Delivery', hint: 'Pay when it arrives' },
];

interface PaymentModalProps {
  total: number;
  currency: string;
  submitting: boolean;
  onCancel: () => void;
  onConfirm: (method: PaymentMethod) => void;
}

/** Payment method selection modal with Escape and backdrop dismiss. */
export function PaymentModal({ total, currency, submitting, onCancel, onConfirm }: PaymentModalProps) {
  const [selected, setSelected] = useState<PaymentMethod>(METHODS[0]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) {
        onCancel();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onCancel, submitting]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/40 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
      onClick={() => {
        if (!submitting) onCancel();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="payment-modal-title"
        onClick={(e) => e.stopPropagation()}
        className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-t-2xl border border-slate-200 bg-white p-5 shadow-xl sm:rounded-2xl"
        style={{ paddingBottom: 'calc(1.25rem + env(safe-area-inset-bottom))' }}
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 id="payment-modal-title" className="text-base font-semibold text-slate-900 sm:text-lg">
            Choose payment method
          </h2>
          <button
            type="button"
            onClick={onCancel}
            disabled={submitting}
            className="rounded-lg p-1 text-xl leading-none text-slate-500 transition hover:bg-slate-100 hover:text-slate-800 disabled:opacity-40"
            aria-label="Close payment modal"
          >
            ✕
          </button>
        </div>

        <div className="space-y-2">
          {METHODS.map((m) => {
            const active = m.id === selected.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => setSelected(m)}
                className={`flex w-full items-center justify-between rounded-xl border p-3 text-left transition ${
                  active
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                    : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                <span>
                  <span className="block text-sm font-medium text-slate-900 sm:text-base">{m.label}</span>
                  <span className="block text-xs text-slate-500">{m.hint}</span>
                </span>
                <span
                  className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border text-xs ${
                    active
                      ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-fg)]'
                      : 'border-slate-300'
                  }`}
                >
                  {active && '✓'}
                </span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          disabled={submitting}
          onClick={() => onConfirm(selected)}
          className="mt-5 w-full rounded-xl bg-[var(--accent)] px-6 py-3 text-base font-semibold tabular-nums text-[var(--accent-fg)] shadow-sm transition hover:bg-[var(--accent-hover)] disabled:opacity-50"
        >
          {submitting ? 'Placing order...' : `Pay ${formatPrice(total, currency)} with ${selected.label}`}
        </button>
      </div>
    </div>
  );
}
