'use client';

import {
  Briefcase,
  CloudRain,
  Coffee,
  Cookie,
  GlassWater,
  Moon,
  Popcorn,
  Repeat,
  ShoppingBasket,
  Sparkles,
  Sun,
  Utensils,
} from 'lucide-react';
import { HomepageIntent } from '@/lib/types';

interface IntentCardProps {
  intent: HomepageIntent;
  onClick: (intent: HomepageIntent) => void;
}

function renderIntentIcon(title: string) {
  const t = title.toLowerCase();
  const cls = 'h-5 w-5 text-[var(--accent)]';
  if (t.includes('heat') || t.includes('refresh')) return <GlassWater className={cls} strokeWidth={1.75} />;
  if (t.includes('warm') || t.includes('coffee') || t.includes('tea')) return <Coffee className={cls} strokeWidth={1.75} />;
  if (t.includes('rain')) return <CloudRain className={cls} strokeWidth={1.75} />;
  if (t.includes('breakfast') || t.includes('morning')) return <Sun className={cls} strokeWidth={1.75} />;
  if (t.includes('snack') || t.includes('bite')) return <Cookie className={cls} strokeWidth={1.75} />;
  if (t.includes('night') && !t.includes('movie')) return <Moon className={cls} strokeWidth={1.75} />;
  if (t.includes('movie')) return <Popcorn className={cls} strokeWidth={1.75} />;
  if (t.includes('office')) return <Briefcase className={cls} strokeWidth={1.75} />;
  if (t.includes('restock')) return <Repeat className={cls} strokeWidth={1.75} />;
  if (t.includes('pantry') || t.includes('staple')) return <ShoppingBasket className={cls} strokeWidth={1.75} />;
  if (t.includes('cook') || t.includes('meal') || t.includes('dinner')) return <Utensils className={cls} strokeWidth={1.75} />;
  return <Sparkles className={cls} strokeWidth={1.75} />;
}

/** Pick card: crisp Lucide icon, title, reason, and match chip. */
export function IntentCard({ intent, onClick }: IntentCardProps) {
  return (
    <button
      type="button"
      onClick={() => onClick(intent)}
      className="group flex w-60 shrink-0 snap-start flex-col rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-sm transition-all duration-200 hover:border-[var(--accent-border)] hover:shadow-card"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--accent-soft)]">
          {renderIntentIcon(intent.title)}
        </span>
        {typeof intent.confidence === 'number' && (
          <span className="rounded-full bg-[var(--accent-soft)] px-2.5 py-0.5 text-xs font-semibold tabular-nums text-[var(--accent)]">
            {intent.confidence}% match
          </span>
        )}
      </div>
      <h3 className="mt-3 font-semibold text-slate-900">{intent.title}</h3>
      {intent.reason && (
        <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-slate-600">{intent.reason}</p>
      )}
      <span className="mt-auto pt-3 text-xs font-semibold text-[var(--accent)] group-hover:underline">
        Shop this →
      </span>
    </button>
  );
}
