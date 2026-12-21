'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { CheckCircle2, Clock, RefreshCw, Sparkles, X } from 'lucide-react';
import { api, ApiError } from '@/lib/api';
import { useCart } from '@/lib/cart';
import { linesFromProducts, smartBundleToBundle } from '@/lib/bundle';
import { BasketTier, CartLine, CategoryRow, Product, TierName } from '@/lib/types';
import { IntentBar } from '@/components/IntentBar';
import { Homepage, clearHomepageCache } from '@/components/homepage/Homepage';
import { ModeToggle } from '@/components/ModeToggle';
import { BoltIcon, GridIcon } from '@/components/icons';

type LoadingKind = 'intent' | 'vision' | 'bundle';

type RetryAction =
  | { kind: 'intent'; text: string }
  | { kind: 'vision'; file: File }
  | { kind: 'bundle'; id: string };

const LOADING_STAGES: Record<LoadingKind, readonly string[]> = {
  intent: [
    'Reading your request...',
    'Picking top-rated items...',
    'Building your baskets...',
  ],
  vision: [
    'Scanning your photo...',
    'Matching items in stock...',
    'Building your baskets...',
  ],
  bundle: [
    'Opening your basket...',
    'Checking live stock...',
  ],
};

/** 1-click sample intents grounded in backend `KNOWN_CATEGORIES`. */
const SAMPLE_INTENTS = [
  'Make paneer bhurji',
  'Movie night snacks',
  'Morning breakfast kit',
  'Coffee & chocolate break',
] as const;

function seedCartFromShopResult(
  mode: 'quick' | 'flash',
  rows: CategoryRow[],
  tiers: Record<TierName, BasketTier>,
): CartLine[] {
  if (mode === 'flash') {
    return linesFromProducts(tiers.Balanced?.items ?? []);
  }
  const defaultCart: CartLine[] = [];
  for (const row of rows) {
    const product = row.alternatives.find((p) => p.id === row.selectedItemId) ?? row.alternatives[0];
    if (product && product.availability === 'in-stock') {
      defaultCart.push({ product, quantity: 1 });
    }
  }
  return defaultCart;
}

const RECENT_SEARCHES_KEY = 'clickon_recent_searches';
const MAX_RECENT_SEARCHES = 5;
const MAX_RECENT_CHARS = 80;

function readRecentSearches(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(RECENT_SEARCHES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((s): s is string => typeof s === 'string')
      .map((s) => s.trim().slice(0, MAX_RECENT_CHARS))
      .filter(Boolean)
      .slice(0, MAX_RECENT_SEARCHES);
  } catch {
    return [];
  }
}

function writeRecentSearches(list: string[]): void {
  if (typeof window === 'undefined') return;
  try {
    if (list.length === 0) localStorage.removeItem(RECENT_SEARCHES_KEY);
    else localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(list));
  } catch {
    // Ignore storage quota/privacy errors.
  }
}

export default function HomePage() {
  const router = useRouter();
  const {
    mode,
    setMode,
    setCart,
    setSubmittedIntent,
    setCategories,
    setRows,
    setTiers,
    setFlashTier,
    setCrossSell,
    setUnfulfilled,
    setAiMeta,
  } = useCart();

  const [intentText, setIntentText] = useState('');
  const [loadingKind, setLoadingKind] = useState<LoadingKind | null>(null);
  const [loadingStage, setLoadingStage] = useState(0);
  const [isSlowRequest, setIsSlowRequest] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [rateLimitCountdown, setRateLimitCountdown] = useState(0);
  const [lastFailedAction, setLastFailedAction] = useState<RetryAction | null>(null);
  const [recentSearches, setRecentSearches] = useState<string[]>([]);
  const [homepageRefreshKey, setHomepageRefreshKey] = useState(0);

  useEffect(() => {
    setRecentSearches(readRecentSearches());
  }, []);

  const saveRecentSearch = useCallback((rawText: string) => {
    const normalized = rawText.trim().slice(0, MAX_RECENT_CHARS);
    if (!normalized) return;
    setRecentSearches((prev) => {
      const next = [
        normalized,
        ...prev.filter((item) => item.toLowerCase() !== normalized.toLowerCase()),
      ].slice(0, MAX_RECENT_SEARCHES);
      writeRecentSearches(next);
      return next;
    });
  }, []);

  const removeRecentSearch = useCallback((target: string) => {
    setRecentSearches((prev) => {
      const next = prev.filter((item) => item !== target);
      writeRecentSearches(next);
      return next;
    });
  }, []);

  const clearRecentSearches = useCallback(() => {
    setRecentSearches([]);
    writeRecentSearches([]);
  }, []);

  const isLoading = loadingKind !== null;

  // Live countdown when rate-limited so "Try again" stays disabled until ready.
  useEffect(() => {
    if (rateLimitCountdown <= 0) return;
    const id = window.setInterval(() => {
      setRateLimitCountdown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [rateLimitCountdown]);

  // Cycle through loading stages and reveal cold-start note after 6 seconds.
  useEffect(() => {
    if (!loadingKind) {
      setLoadingStage(0);
      setIsSlowRequest(false);
      return;
    }

    const totalStages = LOADING_STAGES[loadingKind].length;
    setLoadingStage(0);
    setIsSlowRequest(false);

    const timers: number[] = [];
    if (totalStages > 1) {
      timers.push(window.setTimeout(() => setLoadingStage(1), 1800));
    }
    if (totalStages > 2) {
      timers.push(window.setTimeout(() => setLoadingStage(2), 4200));
    }
    timers.push(window.setTimeout(() => setIsSlowRequest(true), 6000));

    return () => {
      timers.forEach((t) => window.clearTimeout(t));
    };
  }, [loadingKind]);

  // Load shopping data for an intent
  const submitIntent = useCallback(
    async (text: string) => {
      const trimmed = text.trim();
      if (!trimmed) return;

      saveRecentSearch(trimmed);
      setError(null);
      setErrorCode(null);
      setRateLimitCountdown(0);
      setLastFailedAction(null);
      setLoadingKind('intent');
      try {
        const r = await api.shop({ intent: trimmed });
        setSubmittedIntent(trimmed);
        setCategories(r.categories);
        setRows(r.rows);
        setTiers(r.tiers);
        setCrossSell(r.crossSell);
        setUnfulfilled(r.unfulfilledComponents);
        setAiMeta(r.aiMeta ?? null);
        setFlashTier('Balanced');
        setCart(seedCartFromShopResult(mode, r.rows, r.tiers));

        router.push('/shop');
      } catch (err) {
        setLastFailedAction({ kind: 'intent', text: trimmed });
        if (err instanceof ApiError) {
          setErrorCode(err.code);
          if (err.code === 'RATE_LIMITED' || err.status === 429) {
            setRateLimitCountdown(Math.max(1, err.retryAfterSeconds ?? 60));
          }
          setError(err.message);
        } else {
          setError('Something went wrong. Please try again.');
        }
      } finally {
        setLoadingKind(null);
      }
    },
    [mode, router, saveRecentSearch, setSubmittedIntent, setCategories, setRows, setTiers, setCrossSell, setUnfulfilled, setAiMeta, setFlashTier, setCart],
  );

  const handleVisionFile = useCallback(
    async (file: File) => {
      setError(null);
      setErrorCode(null);
      setRateLimitCountdown(0);
      setLastFailedAction(null);

      // Client-side guard: reject > 5 MB before uploading.
      const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
      if (file.size > MAX_IMAGE_BYTES) {
        setError('File size greater than 5 MB. Please upload a smaller image and try again.');
        return;
      }

      setLoadingKind('vision');
      try {
        const { intent, categories, aiMeta: visionMeta } = await api.imageIntent(file);
        const r = await api.shop({ intent, categories });

        setSubmittedIntent(intent);
        setCategories(r.categories);
        setCrossSell(r.crossSell);
        setUnfulfilled(r.unfulfilledComponents);
        setRows(r.rows);
        setTiers(r.tiers);
        setAiMeta(r.aiMeta?.fallbackUsed ? r.aiMeta : (visionMeta ?? null));
        setFlashTier('Balanced');
        setCart(seedCartFromShopResult(mode, r.rows, r.tiers));

        router.push('/shop');
      } catch (err) {
        setLastFailedAction({ kind: 'vision', file });
        if (err instanceof ApiError) {
          setErrorCode(err.code);
          if (err.code === 'RATE_LIMITED' || err.status === 429) {
            setRateLimitCountdown(Math.max(1, err.retryAfterSeconds ?? 60));
            setError(err.message);
          } else if (err.code === 'NO_INTENT' || err.status === 422) {
            setError('Picture not clear. Please try again with a clearer image.');
          } else if (err.code === 'FILE_TOO_LARGE') {
            setLastFailedAction(null);
            setError('File size greater than 5 MB. Please upload a smaller image and try again.');
          } else if (err.code === 'UNSUPPORTED_IMAGE') {
            setLastFailedAction(null);
            setError(err.message);
          } else if (err.code === 'TIMEOUT' || err.code === 'NETWORK_ERROR' || err.code === 'SERVER_UNAVAILABLE') {
            setError(err.message);
          } else {
            setError('Could not read the image. Please try again.');
          }
        } else {
          setError('Could not read the image. Please try again.');
        }
      } finally {
        setLoadingKind(null);
      }
    },
    [mode, router, setSubmittedIntent, setCategories, setCrossSell, setUnfulfilled, setRows, setTiers, setAiMeta, setFlashTier, setCart],
  );

  const handleSmartBundle = useCallback(
    async (id: string) => {
      setError(null);
      setLastFailedAction(null);
      setLoadingKind('bundle');
      try {
        const { smartBundle } = await api.getSmartBundle(id);
        const b = smartBundleToBundle(smartBundle);
        let cross: Product[] = [];
        try {
          cross = (await api.crossSell(b.intent)).crossSell;
        } catch {
          cross = [];
        }

        setSubmittedIntent(smartBundle.label);
        setCategories(b.intent.components.map((c) => c.name));
        setRows(b.rows);
        setTiers(b.tiers);
        setFlashTier('Balanced');
        setCrossSell(cross);
        setUnfulfilled([]);
        setAiMeta(null);
        setCart(seedCartFromShopResult(mode, b.rows, b.tiers));

        router.push('/shop');
      } catch (err) {
        if (err instanceof ApiError && err.status === 404) {
          clearHomepageCache();
          setHomepageRefreshKey((k) => k + 1);
          setLastFailedAction(null);
          setError('Baskets were refreshed. Please tap one again.');
        } else {
          setLastFailedAction({ kind: 'bundle', id });
          setError(err instanceof ApiError ? err.message : 'Basket could not be loaded.');
        }
      } finally {
        setLoadingKind(null);
      }
    },
    [mode, router, setSubmittedIntent, setCategories, setRows, setTiers, setFlashTier, setCrossSell, setUnfulfilled, setAiMeta, setCart],
  );

  const handleRetry = useCallback(() => {
    if (!lastFailedAction) return;
    if (lastFailedAction.kind === 'intent') {
      void submitIntent(lastFailedAction.text);
    } else if (lastFailedAction.kind === 'vision') {
      void handleVisionFile(lastFailedAction.file);
    } else {
      void handleSmartBundle(lastFailedAction.id);
    }
  }, [lastFailedAction, submitIntent, handleVisionFile, handleSmartBundle]);

  const handleChipClick = useCallback(
    (sample: string) => {
      setIntentText(sample);
      void submitIntent(sample);
    },
    [submitIntent],
  );

  const activeStages = loadingKind ? LOADING_STAGES[loadingKind] : [];
  const isFlash = mode === 'flash';
  const progressPct = activeStages.length > 0 ? Math.min(90, Math.round(((loadingStage + 1) / activeStages.length) * 85)) : 30;

  return (
    <div className="relative overflow-x-clip">
      {error && (
        <div className="sticky top-14 z-30 mx-auto max-w-3xl px-3 sm:top-16 sm:px-4">
          <div
            role="alert"
            className="mt-3 flex flex-col gap-2 rounded-2xl border border-red-200 bg-red-50 px-3 py-3 text-sm text-red-700 shadow-sm sm:flex-row sm:items-center sm:justify-between sm:px-4"
          >
            <span className="min-w-0 break-words">
              {errorCode === 'RATE_LIMITED' && rateLimitCountdown > 0
                ? `You're searching fast! Please wait ${rateLimitCountdown}s before trying again (limit: 5 searches per minute).`
                : error}
            </span>
            <div className="flex shrink-0 items-center gap-3 self-end sm:self-auto">
              {lastFailedAction && (
                <button
                  type="button"
                  disabled={errorCode === 'RATE_LIMITED' && rateLimitCountdown > 0}
                  onClick={handleRetry}
                  className="inline-flex items-center gap-1 whitespace-nowrap rounded-xl bg-red-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <RefreshCw className="h-3.5 w-3.5" strokeWidth={1.75} />
                  {errorCode === 'RATE_LIMITED' && rateLimitCountdown > 0
                    ? `Wait ${rateLimitCountdown}s`
                    : 'Try again'}
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setError(null);
                  setErrorCode(null);
                  setRateLimitCountdown(0);
                  setLastFailedAction(null);
                }}
                className="whitespace-nowrap text-xs font-medium underline hover:text-red-900 sm:text-sm"
              >
                Dismiss
              </button>
            </div>
          </div>
        </div>
      )}

      {isLoading && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/25 px-4 backdrop-blur-sm"
          role="status"
          aria-live="polite"
        >
          <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="mb-4 flex items-center gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[var(--accent)] text-white shadow-sm">
                {isFlash ? (
                  <BoltIcon className="flash-bolt h-6 w-6" />
                ) : (
                  <Sparkles className="h-5 w-5 animate-pulse" strokeWidth={1.75} />
                )}
              </div>
              <div className="min-w-0">
                <p className="text-sm font-bold text-slate-900">
                  {activeStages[loadingStage] ?? 'Preparing your basket...'}
                </p>
                <p className="text-xs text-slate-500">
                  {isFlash ? 'Flash Mode (3-tier baskets)' : 'Quick Mode (top brand picks)'}
                </p>
              </div>
            </div>

            <div className="mb-4 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-[var(--accent)] transition-all duration-700 ease-out"
                style={{ width: `${progressPct}%` }}
              />
            </div>

            <ul className="space-y-2.5">
              {activeStages.map((stage, idx) => {
                const done = idx < loadingStage;
                const current = idx === loadingStage;
                return (
                  <li key={stage} className="flex items-center gap-2.5 text-xs sm:text-sm">
                    {done ? (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--accent)]" strokeWidth={1.75} />
                    ) : current ? (
                      <span
                        className="h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-slate-200"
                        style={{ borderTopColor: 'var(--accent)' }}
                      />
                    ) : (
                      <span className="h-2.5 w-2.5 shrink-0 translate-x-[3px] rounded-full bg-slate-300" />
                    )}
                    <span
                      className={
                        current
                          ? 'font-medium text-slate-900'
                          : done
                            ? 'text-slate-600'
                            : 'text-slate-500'
                      }
                    >
                      {stage}
                    </span>
                  </li>
                );
              })}
            </ul>

            {isSlowRequest && (
              <p className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-center text-xs text-amber-800 animate-fade-in">
                Waking up our servers. First search can take up to 20 seconds.
              </p>
            )}
          </div>
        </div>
      )}

      <div className="mx-auto max-w-3xl px-3 pb-14 sm:px-6">
        <section className="pt-6 sm:pt-8">
          {/* Compact Hero Framing */}
          <div className="mb-4 text-center sm:mb-5">
            <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
              What&apos;s on your list{' '}
              <span className="text-[var(--accent)] transition-colors duration-200">
                today?
              </span>
            </h1>
            <p className="mx-auto mt-1.5 max-w-lg text-sm text-slate-600 sm:text-base">
              Type a recipe, craving, or errand to get a ready-to-buy basket in seconds.
            </p>
          </div>

          {/* Mode Header + Switcher + Dynamic Helper Caption */}
          <div className="mb-4 flex flex-col items-center gap-2 sm:mb-5">
            <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[var(--accent)] transition-colors duration-200 sm:text-sm">
              {isFlash ? (
                <BoltIcon className="flash-bolt h-4 w-4 sm:h-5 sm:w-5" />
              ) : (
                <GridIcon className="h-4 w-4 sm:h-5 sm:w-5" />
              )}
              <span>{isFlash ? 'Flash Mode' : 'Quick Mode'}</span>
            </div>
            <ModeToggle mode={mode} onChange={setMode} />
            <p className="max-w-md px-2 text-center text-xs text-slate-600 sm:text-[13px]">
              {isFlash
                ? 'Pick from Budget, Balanced, or Premium baskets ready to check out.'
                : 'Browse top picks by item and swap brands as you like.'}
            </p>
          </div>

          <IntentBar
            value={intentText}
            onChange={setIntentText}
            onSubmit={submitIntent}
            onVisionStart={() => {
              setError(null);
              setLastFailedAction(null);
            }}
            onVisionFile={handleVisionFile}
            onRecognized={(text) => setIntentText(text)}
            onError={(msg) => {
              setLastFailedAction(null);
              setError(msg);
            }}
            disabled={isLoading}
          />

          {/* 1-Click Sample Intent Chips */}
          <div
            data-tour="sample-chips"
            className="mt-2.5 flex flex-wrap items-center justify-center gap-2 px-1"
          >
            {SAMPLE_INTENTS.map((sample) => (
              <button
                key={sample}
                type="button"
                disabled={isLoading}
                onClick={() => handleChipClick(sample)}
                className="rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-700 shadow-sm transition-all duration-200 hover:border-[var(--accent)] hover:bg-[var(--accent-soft)] hover:text-[var(--accent)] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 motion-reduce:transition-none"
              >
                {sample}
              </button>
            ))}
          </div>

          {/* Recent Searches (hidden when empty) */}
          {recentSearches.length > 0 && (
            <div className="mt-2.5 flex flex-wrap items-center justify-center gap-1.5 px-1">
              <span className="mr-0.5 inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500">
                <Clock className="h-3 w-3" strokeWidth={1.75} />
                Recent
              </span>
              {recentSearches.map((query) => (
                <span
                  key={query}
                  className="inline-flex max-w-[200px] items-center rounded-full border border-slate-200 bg-slate-50 text-xs text-slate-700 transition hover:border-[var(--accent-border)]"
                >
                  <button
                    type="button"
                    disabled={isLoading}
                    onClick={() => handleChipClick(query)}
                    className="truncate py-1 pl-2.5 pr-1 font-medium transition hover:text-[var(--accent)] active:scale-[0.98] disabled:opacity-50 motion-reduce:transition-none"
                  >
                    {query}
                  </button>
                  <button
                    type="button"
                    disabled={isLoading}
                    onClick={() => removeRecentSearch(query)}
                    aria-label={`Remove ${query}`}
                    className="shrink-0 rounded-full p-1 pr-1.5 text-slate-400 transition hover:text-slate-900 disabled:opacity-50"
                  >
                    <X className="h-3 w-3" strokeWidth={2} />
                  </button>
                </span>
              ))}
              <button
                type="button"
                onClick={clearRecentSearches}
                className="ml-1 text-[11px] font-medium text-slate-500 underline-offset-2 transition hover:text-slate-900 hover:underline"
              >
                Clear
              </button>
            </div>
          )}
        </section>

        <section className="mt-8 sm:mt-10">
          <Homepage
            onIntent={submitIntent}
            onBundle={handleSmartBundle}
            disabled={isLoading}
            refreshKey={homepageRefreshKey}
          />
        </section>
      </div>
    </div>
  );
}
