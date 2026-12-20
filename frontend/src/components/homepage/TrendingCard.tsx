'use client';

import {
  Coffee,
  Cookie,
  CupSoda,
  Flame,
  GlassWater,
  IceCream,
  Nut,
  Utensils,
} from 'lucide-react';
import { HomepageIntent } from '@/lib/types';

interface TrendingCardProps {
  intent: HomepageIntent;
  rank: number;
  onClick: (intent: HomepageIntent) => void;
}

function renderTrendingIcon(title: string) {
  const t = title.toLowerCase();
  const cls = 'h-5 w-5 text-[var(--accent)]';
  if (t.includes('coffee') || t.includes('tea')) return <Coffee className={cls} strokeWidth={1.75} />;
  if (t.includes('ice cream')) return <IceCream className={cls} strokeWidth={1.75} />;
  if (t.includes('cold drink') || t.includes('juice') || t.includes('coconut')) return <CupSoda className={cls} strokeWidth={1.75} />;
  if (t.includes('water')) return <GlassWater className={cls} strokeWidth={1.75} />;
  if (t.includes('noodle') || t.includes('soup') || t.includes('oil')) return <Utensils className={cls} strokeWidth={1.75} />;
  if (t.includes('biscuit') || t.includes('cookie') || t.includes('chip') || t.includes('chocolate') || t.includes('namkeen')) {
    return <Cookie className={cls} strokeWidth={1.75} />;
  }
  if (t.includes('dry fruit') || t.includes('honey')) return <Nut className={cls} strokeWidth={1.75} />;
  return <Flame className={cls} strokeWidth={1.75} />;
}

/** Compact trending card: rank badge + Lucide icon + title. */
export function TrendingCard({ intent, rank, onClick }: TrendingCardProps) {
  return (
    <button
      type="button"
      onClick={() => onClick(intent)}
      className="flex w-36 shrink-0 snap-start flex-col items-start gap-2.5 rounded-2xl border border-slate-200 bg-white p-3.5 text-left shadow-sm transition-all duration-200 hover:border-[var(--accent-border)] hover:shadow-card"
    >
      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--accent-soft)]">
        {renderTrendingIcon(intent.title)}
      </div>
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-wide tabular-nums text-slate-500">
          #{rank} trending
        </p>
        <p className="mt-0.5 text-sm font-semibold text-slate-900">{intent.title}</p>
      </div>
    </button>
  );
}
