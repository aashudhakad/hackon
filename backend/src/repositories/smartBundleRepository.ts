import { isMongoConnected } from '../config/db';
import { logger } from '../config/logger';
import { ProductModel } from '../models/Product';
import { SmartBundleModel, toSmartBundle } from '../models/SmartBundle';
import { BasketTier, Product, SmartBundle, TierName } from '../types/domain';
import { SAMPLE_SMART_BUNDLES } from '../seed/seedData';
import { catalogRepository } from './catalogRepository';

const DB_BUNDLE_CACHE_TTL_MS = 10 * 60 * 1000;
const PER_CATEGORY_LIMIT = 24;
const MAX_ITEMS_PER_BUNDLE = 4;

interface BundleSpec {
  id: string;
  label: string;
  /** Primary categories chosen from backend `KNOWN_CATEGORIES`. */
  categories: string[];
  /** Optional backup categories if a primary category has too few in-stock DB products. */
  fallbacks?: string[];
}

const BUNDLE_SPECS: readonly BundleSpec[] = [
  {
    id: 'sb-morning-breakfast',
    label: 'Morning Breakfast',
    categories: ['milk', 'bread', 'butter', 'eggs'],
    fallbacks: ['fruit jam', 'oats'],
  },
  {
    id: 'sb-movie-night',
    label: 'Movie Night',
    categories: ['popcorn', 'chips', 'cold drink', 'chocolate'],
    fallbacks: ['nachos', 'soda'],
  },
  {
    id: 'sb-chai-time',
    label: 'Chai & Snacks',
    categories: ['tea', 'biscuits', 'namkeen'],
    fallbacks: ['rusk', 'khakhra'],
  },
  {
    id: 'sb-morning-coffee',
    label: 'Coffee Break',
    categories: ['coffee', 'milk', 'biscuits'],
    fallbacks: ['sugar', 'cold coffee'],
  },
  {
    id: 'sb-late-night-study',
    label: 'Late-Night Study',
    categories: ['noodles', 'cup noodles', 'energy drink', 'chocolate'],
    fallbacks: ['chips', 'coffee'],
  },
  {
    id: 'sb-home-cleaning',
    label: 'Home Cleaning',
    categories: ['detergent', 'dishwash', 'floor cleaner'],
    fallbacks: ['surface cleaner', 'scrubber', 'kitchen roll'],
  },
];

let dbBundleCache: { bundles: SmartBundle[]; expiresAt: number } | null = null;
let inFlightBuild: Promise<SmartBundle[]> | null = null;

function clone(bundle: SmartBundle): SmartBundle {
  return JSON.parse(JSON.stringify(bundle)) as SmartBundle;
}

function hasValidImage(p: Product): boolean {
  const url = (p.image ?? '').trim();
  return url.startsWith('https://') || url.startsWith('http://');
}

function tierTotal(items: Product[]): number {
  const sum = items.reduce((acc, p) => acc + Math.max(0, p.price), 0);
  return Math.round(sum * 100) / 100;
}

function valueScore(p: Product): number {
  const price = p.price > 0 ? p.price : 1;
  return (p.ratings * Math.log10(p.noOfRatings + 10)) / price;
}

/** Prefer priced products with real image URLs so Smart Bundles look sharp and check out cleanly. */
function preferredPool(pool: Product[]): Product[] {
  const priced = pool.filter((p) => p.price > 0);
  const base = priced.length > 0 ? priced : pool;
  const withImage = base.filter(hasValidImage);
  return withImage.length > 0 ? withImage : base;
}

function pickBudget(pool: Product[]): Product {
  return preferredPool(pool)
    .slice()
    .sort((a, b) => a.price - b.price || b.rank - a.rank)[0];
}

function pickPremium(pool: Product[], avoidIds: Set<string>): Product {
  const sorted = preferredPool(pool)
    .slice()
    .sort((a, b) => b.ratings - a.ratings || b.noOfRatings - a.noOfRatings || b.price - a.price);
  return sorted.find((p) => !avoidIds.has(p.id)) ?? sorted[0];
}

function pickBalanced(pool: Product[], avoidIds: Set<string>): Product {
  const sorted = preferredPool(pool)
    .slice()
    .sort((a, b) => valueScore(b) - valueScore(a) || b.ratings - a.ratings);
  return sorted.find((p) => !avoidIds.has(p.id)) ?? sorted[0];
}

function buildBundleFromPools(
  spec: BundleSpec,
  poolsByCategory: Map<string, Product[]>,
): SmartBundle | null {
  const selectedCategories: string[] = [];

  for (const cat of spec.categories) {
    if ((poolsByCategory.get(cat)?.length ?? 0) > 0 && !selectedCategories.includes(cat)) {
      selectedCategories.push(cat);
      if (selectedCategories.length >= MAX_ITEMS_PER_BUNDLE) break;
    }
  }

  if (selectedCategories.length < 3 && spec.fallbacks) {
    for (const cat of spec.fallbacks) {
      if ((poolsByCategory.get(cat)?.length ?? 0) > 0 && !selectedCategories.includes(cat)) {
        selectedCategories.push(cat);
        if (selectedCategories.length >= 3) break;
      }
    }
  }

  if (selectedCategories.length === 0) return null;

  const budget: Product[] = [];
  const balanced: Product[] = [];
  const premium: Product[] = [];

  for (const cat of selectedCategories) {
    const pool = poolsByCategory.get(cat) ?? [];
    if (pool.length === 0) continue;

    // Pick distinct items across tiers when possible so Quick Mode gets richer alternatives.
    const budgetPick = pickBudget(pool);
    const premiumPick = pickPremium(pool, new Set([budgetPick.id]));
    const balancedPick = pickBalanced(pool, new Set([budgetPick.id, premiumPick.id]));

    budget.push({ ...budgetPick });
    balanced.push({ ...balancedPick });
    premium.push({ ...premiumPick });
  }

  if (balanced.length === 0) return null;

  const preassembled: Record<TierName, BasketTier> = {
    Budget: { tier: 'Budget', items: budget, total: tierTotal(budget) },
    Balanced: { tier: 'Balanced', items: balanced, total: tierTotal(balanced) },
    Premium: { tier: 'Premium', items: premium, total: tierTotal(premium) },
  };

  return { id: spec.id, label: spec.label, preassembled };
}

async function buildDbBackedBundles(): Promise<SmartBundle[]> {
  const allCategories = Array.from(
    new Set(
      BUNDLE_SPECS.flatMap((spec) => [...spec.categories, ...(spec.fallbacks ?? [])]),
    ),
  );

  const catalog = await catalogRepository.getProductsByCategories(allCategories, PER_CATEGORY_LIMIT);
  const poolsByCategory = new Map<string, Product[]>();
  const seenByCategory = new Map<string, Set<string>>();

  for (const product of catalog.products) {
    if (product.availability !== 'in-stock') continue;
    const key = (product.component || product.category || '').trim().toLowerCase();
    if (!key) continue;

    let seen = seenByCategory.get(key);
    if (!seen) {
      seen = new Set<string>();
      seenByCategory.set(key, seen);
    }
    if (seen.has(product.id)) continue;
    seen.add(product.id);

    const list = poolsByCategory.get(key) ?? [];
    list.push(product);
    poolsByCategory.set(key, list);
  }

  const bundles: SmartBundle[] = [];
  for (const spec of BUNDLE_SPECS) {
    const built = buildBundleFromPools(spec, poolsByCategory);
    if (built) bundles.push(built);
  }

  logger.info('smart_bundles_built_from_db', {
    event: 'smart_bundles',
    count: bundles.length,
    ids: bundles.map((b) => b.id),
  });

  if (bundles.length > 0) {
    dbBundleCache = { bundles, expiresAt: Date.now() + DB_BUNDLE_CACHE_TTL_MS };
  }
  return bundles;
}

function collectBundleItemIds(bundles: SmartBundle[]): string[] {
  const ids = new Set<string>();
  for (const bundle of bundles) {
    for (const tier of Object.values(bundle.preassembled)) {
      for (const item of tier.items) {
        if (item?.id) ids.add(item.id);
      }
    }
  }
  return Array.from(ids);
}

/** Verifies every product ID referenced by Mongo `smartbundles` docs exists in-stock in `products`. */
async function areBundlesValidInDb(bundles: SmartBundle[]): Promise<boolean> {
  const referencedIds = collectBundleItemIds(bundles);
  if (referencedIds.length === 0) return false;

  const existing = await ProductModel.find(
    { id: { $in: referencedIds }, availability: 'in-stock' },
    { id: 1 },
  )
    .lean<{ id: string }[]>()
    .exec();

  const existingSet = new Set(existing.map((doc) => doc.id));
  const missingIds = referencedIds.filter((id) => !existingSet.has(id));
  if (missingIds.length > 0) {
    logger.warn('smart_bundles_stale_db_docs_ignored', {
      event: 'smart_bundles',
      missingCount: missingIds.length,
      sampleMissingIds: missingIds.slice(0, 6),
    });
    return false;
  }
  return true;
}

async function resolveMongoBundles(): Promise<SmartBundle[]> {
  const docs = await SmartBundleModel.find().limit(6).exec();
  if (docs.length > 0) {
    const parsed = docs.map((d) => toSmartBundle(d.toObject()));
    if (await areBundlesValidInDb(parsed)) {
      dbBundleCache = { bundles: parsed, expiresAt: Date.now() + DB_BUNDLE_CACHE_TTL_MS };
      return parsed;
    }
  }
  return buildDbBackedBundles();
}

async function getDbBackedBundles(): Promise<SmartBundle[]> {
  if (dbBundleCache && dbBundleCache.expiresAt > Date.now()) {
    return dbBundleCache.bundles;
  }
  if (!inFlightBuild) {
    inFlightBuild = resolveMongoBundles().finally(() => {
      inFlightBuild = null;
    });
  }
  return inFlightBuild;
}

/**
 * Smart Bundle repository.
 *
 * - When MongoDB is connected: checks `smartbundles` docs and verifies all
 *   referenced item IDs actually exist in-stock in `products`. If the
 *   collection is empty OR contains stale `seed.ts` docs (like `coffee-1`),
 *   builds the 4 bundles from real `in-stock` DB products. Caches the result
 *   in memory for 10 minutes so `list()` and `findById()` stay consistent.
 * - Only falls back to `SAMPLE_SMART_BUNDLES` when MongoDB is disconnected.
 */
export const smartBundleRepository = {
  async list(): Promise<SmartBundle[]> {
    if (isMongoConnected()) {
      const bundles = await getDbBackedBundles();
      return bundles.map(clone);
    }
    return SAMPLE_SMART_BUNDLES.map(clone);
  },

  async findById(id: string): Promise<SmartBundle | null> {
    if (isMongoConnected()) {
      const bundles = await getDbBackedBundles();
      const found = bundles.find((b) => b.id === id);
      return found ? clone(found) : null;
    }
    const found = SAMPLE_SMART_BUNDLES.find((b) => b.id === id);
    return found ? clone(found) : null;
  },
};
