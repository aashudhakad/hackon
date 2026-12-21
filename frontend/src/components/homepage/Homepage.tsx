'use client';

import { useEffect, useState } from 'react';
import {
  Briefcase,
  CloudRain,
  Coffee,
  Dumbbell,
  GlassWater,
  Heart,
  Home,
  Pill,
  Popcorn,
  ShoppingBag,
  Sparkles,
  SprayCan,
  TrendingUp,
  Utensils,
  Zap,
} from 'lucide-react';
import { api } from '@/lib/api';
import { getGeo, tzOffsetMinutes } from '@/lib/geo';
import { getCached, setCached } from '@/lib/clientCache';
import { HomepageFull, HomepageIntent } from '@/lib/types';
import { SectionHeader } from './SectionHeader';
import { IntentCard } from './IntentCard';
import { TrendingCard } from './TrendingCard';
import { HomeSkeleton } from './HomeSkeleton';

const CACHE_KEY = 'aie:homepage:v2';
const LEGACY_CACHE_KEY = 'aie:homepage:v1';
const CACHE_TTL_MS = 2 * 60 * 60 * 1000;

export function clearHomepageCache(): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(CACHE_KEY);
    localStorage.removeItem(LEGACY_CACHE_KEY);
  } catch {
    // Ignore storage errors.
  }
}

interface HomepageProps {
  onIntent: (query: string) => void;
  onBundle: (id: string) => void;
  disabled?: boolean;
  refreshKey?: number;
}

const TIME_GREETING: Record<string, string> = {
  morning: 'Good morning',
  afternoon: 'Good afternoon',
  evening: 'Good evening',
  night: 'Late night',
};

function renderBundleIcon(id: string, label: string) {
  const t = label.toLowerCase();
  const i = id.toLowerCase();
  const cls = 'h-5 w-5 text-[var(--accent)] transition-colors duration-200';

  if (i.includes('movie') || t.includes('movie') || t.includes('party')) return <Popcorn className={cls} strokeWidth={1.75} />;
  if (i.includes('study') || t.includes('study') || i.includes('maggi') || t.includes('maggi') || t.includes('noodle')) {
    return <Utensils className={cls} strokeWidth={1.75} />;
  }
  if (i.includes('workout') || t.includes('gym')) return <Dumbbell className={cls} strokeWidth={1.75} />;
  if (i.includes('guest') || t.includes('host')) return <Home className={cls} strokeWidth={1.75} />;
  if (i.includes('rain') || t.includes('weather')) return <CloudRain className={cls} strokeWidth={1.75} />;
  if (i.includes('clean') || t.includes('wash') || t.includes('emergency')) return <SprayCan className={cls} strokeWidth={1.75} />;
  if (i.includes('breakfast') || t.includes('breakfast') || t.includes('morning') || t.includes('coffee') || t.includes('tea') || t.includes('chai')) {
    return <Coffee className={cls} strokeWidth={1.75} />;
  }
  if (i.includes('hangover') || t.includes('party')) return <GlassWater className={cls} strokeWidth={1.75} />;
  if (i.includes('period') || t.includes('cramp') || t.includes('care')) return <Heart className={cls} strokeWidth={1.75} />;
  if (i.includes('office') || t.includes('desk')) return <Briefcase className={cls} strokeWidth={1.75} />;
  if (i.includes('recovery') || t.includes('sick')) return <Pill className={cls} strokeWidth={1.75} />;

  return <ShoppingBag className={cls} strokeWidth={1.75} />;
}

export function Homepage({ onIntent, onBundle, disabled, refreshKey = 0 }: HomepageProps) {
  const [data, setData] = useState<HomepageFull | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        localStorage.removeItem(LEGACY_CACHE_KEY);
      } catch {
        // Ignore storage errors.
      }
      const cached = refreshKey === 0 ? getCached<HomepageFull>(CACHE_KEY, CACHE_TTL_MS) : null;
      if (cached) {
        setData(cached);
        setLoading(false);
        return;
      }

      setLoading(true);
      setError(false);
      try {
        const geo = await getGeo();
        const full = await api.homepageFull({
          lat: geo?.lat,
          lon: geo?.lon,
          tz: tzOffsetMinutes(),
        });
        if (!cancelled) {
          setData(full);
          setCached(CACHE_KEY, full);
        }
      } catch {
        if (!cancelled) setError(true);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [refreshKey]);

  if (loading) return <HomeSkeleton />;

  if (error || !data) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-600 shadow-sm">
        Recommendations are temporarily unavailable. Use the bar above to build a basket.
      </div>
    );
  }

  const { personalized, trending, smartBundles } = data;
  const ctx = personalized.context;
  const greeting = TIME_GREETING[ctx.timeBucket] ?? 'Today';
  const weatherLabel =
    ctx.weather.bucket !== 'unknown' &&
    ctx.weather.condition &&
    ctx.weather.condition.trim().toLowerCase() !== 'unknown'
      ? ctx.weather.condition.trim()
      : null;
  const personalizedSubtitle = weatherLabel ? `${greeting} · ${weatherLabel}` : greeting;
  const handleIntent = (i: HomepageIntent) => onIntent(i.query);

  return (
    <div className="space-y-9">
      {/* Picks for you */}
      {personalized.intents.length > 0 && (
        <section>
          <SectionHeader
            title="Picked for right now"
            subtitle={personalizedSubtitle}
            icon={<Sparkles className="h-4 w-4 text-[var(--accent)]" strokeWidth={1.75} />}
          />
          <div className="-mx-3 flex snap-x snap-mandatory items-stretch gap-3 overflow-x-auto px-3 pb-2 sm:mx-0 sm:px-0">
            {personalized.intents.map((i) => (
              <IntentCard key={i.id} intent={i} onClick={handleIntent} />
            ))}
          </div>
        </section>
      )}

      {/* Trending */}
      {trending.intents.length > 0 && (
        <section>
          <SectionHeader
            title="Trending near you"
            icon={<TrendingUp className="h-4 w-4 text-[var(--accent)]" strokeWidth={1.75} />}
          />
          <div className="-mx-3 flex snap-x snap-mandatory items-stretch gap-3 overflow-x-auto px-3 pb-2 sm:mx-0 sm:px-0">
            {trending.intents.map((i, idx) => (
              <TrendingCard key={i.id} intent={i} rank={idx + 1} onClick={handleIntent} />
            ))}
          </div>
        </section>
      )}

      {/* Ready Baskets */}
      {smartBundles.smartBundles.length > 0 && (
        <section data-tour="ready-baskets">
          <SectionHeader
            title="Ready baskets"
            subtitle="Tap to open"
            icon={<Zap className="h-4 w-4 text-[var(--accent)]" strokeWidth={1.75} />}
          />
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {smartBundles.smartBundles.map((b) => (
              <button
                key={b.id}
                type="button"
                disabled={disabled}
                onClick={() => onBundle(b.id)}
                className="group flex h-28 flex-col items-center justify-center gap-2.5 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm transition-all duration-200 hover:border-[var(--accent-border)] hover:bg-[var(--accent-soft)]/50 hover:shadow-card active:scale-[0.98] disabled:opacity-50 motion-reduce:transition-none"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--accent-soft)] transition-transform duration-200 group-hover:scale-105">
                  {renderBundleIcon(b.id, b.label)}
                </div>
                <span className="line-clamp-2 text-center text-xs font-semibold leading-tight text-slate-800 sm:text-sm">
                  {b.label}
                </span>
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
