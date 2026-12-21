/**
 * Shared domain types for Amazon Instant Engine / ClickOn.
 */

export type AiStatus = 'ok' | 'rate_limited' | 'quota_exhausted' | 'unavailable';

export interface AiMeta {
  status: AiStatus;
  fallbackUsed: boolean;
  message?: string;
  retryAfterSeconds?: number;
}

/** A single required component extracted from an intent (e.g. "Flour"). */
export interface RequiredComponent {
  /** Human-readable component name, e.g. "Flour", "Butter". */
  name: string;
  /** Defined ordering used to render Category_Rows. */
  sequence: number;
  /** Category/theme attributes used for cross-sell relevance. */
  themes: string[];
}

/** The structured intent — the contract between inputs and bundle generation. */
export interface StructuredIntent {
  /** Original natural-language text, 1..500 chars. */
  rawText: string;
  /** At least one component when parsing succeeds. */
  components: RequiredComponent[];
}

export type Availability = 'in-stock' | 'out-of-stock';

/**
 * Raw catalog product as imported from the source CSV.
 */
export interface RawProduct {
  id: string;
  name: string;
  mainCategory: string; // CSV: main_category
  subCategory: string; // CSV: sub_category
  category: string; // CSV: Category (granular, e.g. "ghee", "chocolate")
  image: string; // CSV: image
  link: string; // CSV: link
  ratings: number; // CSV: ratings (0..5)
  noOfRatings: number; // CSV: no_of_ratings
  discountPrice: number; // CSV: discount_price (INR)
  actualPrice: number; // CSV: actual_price (INR)
  availability: Availability;
}

/**
 * A catalog product with normalized engine fields.
 */
export interface Product extends RawProduct {
  brand: string;
  component: string;
  price: number;
  currency: string;
  rank: number;
  themes: string[];
}

export type TierName = 'Budget' | 'Balanced' | 'Premium';

export const TIER_NAMES: TierName[] = ['Budget', 'Balanced', 'Premium'];

export interface BasketTier {
  tier: TierName;
  items: Product[];
  total: number;
}

export type CategoryRowState = 'normal' | 'empty' | 'unavailable' | 'substituted';

export interface CategoryRow {
  component: RequiredComponent;
  alternatives: Product[];
  selectedItemId: string | null;
  state: CategoryRowState;
}

export interface Bundle {
  intent: StructuredIntent;
  rows: CategoryRow[];
  tiers: Record<TierName, BasketTier>;
  confidence: number;
  unfulfilledComponents: string[];
  explanation: string | null;
  lowConfidence: boolean;
}

export interface SmartBundle {
  id: string;
  label: string;
  preassembled: Record<TierName, BasketTier>;
}

export interface CartSummary {
  items: Product[];
  total: number;
  currency: string;
}

export type OrderStatus = 'confirmed' | 'processing' | 'in-transit' | 'delivered' | 'failed';

/** Explicit, server-verified order line item persisted in MongoDB. */
export interface OrderItem {
  productId: string;
  id: string;
  name: string;
  brand: string;
  category: string;
  component: string;
  price: number;
  quantity: number;
  currency: string;
  image: string;
}

export interface Order {
  id: string;
  userId?: string;
  items: OrderItem[];
  total: number;
  createdAt: string;
  status: OrderStatus;
  paymentMethod?: string;
  currency?: string;
  isDemo?: boolean;
  expiresAt?: Date;
}

export interface Catalog {
  products: Product[];
}

export interface ImageInput {
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp' | 'image/heic' | 'image/heif' | 'image/avif';
  sizeBytes: number;
  data: Buffer;
}

export interface AudioClip {
  mimeType: string;
  durationMs: number;
  sizeBytes: number;
  data: Buffer;
}

export type RecognitionSource = 'client-recognizer' | 'audio-intent-processor';

export interface RecognizedIntent {
  text: string;
  source: RecognitionSource;
}
