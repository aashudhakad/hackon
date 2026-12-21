import {
  AiMeta,
  BasketTier,
  Bundle,
  CategoryRow,
  HomepageFull,
  Order,
  Product,
  SmartBundle,
  StructuredIntent,
  TierName,
} from './types';

/**
 * Thin API client. All calls go through Next's `/api/*` rewrite, which proxies
 * to the backend (configured via NEXT_PUBLIC_API_BASE_URL).
 */

export class ApiError extends Error {
  code: string;
  rawText?: string;
  status: number;
  retryAfterSeconds?: number;

  constructor(
    message: string,
    code: string,
    status: number,
    rawText?: string,
    retryAfterSeconds?: number,
  ) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
    this.status = status;
    this.rawText = rawText;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

function parseRetryAfter(
  res: Response,
  err?: { retryAfterSeconds?: number },
): number | undefined {
  if (typeof err?.retryAfterSeconds === 'number' && Number.isFinite(err.retryAfterSeconds) && err.retryAfterSeconds > 0) {
    return Math.ceil(err.retryAfterSeconds);
  }
  const header = res.headers.get('retry-after');
  if (header) {
    const n = Number(header.trim());
    if (Number.isFinite(n) && n > 0) return Math.ceil(n);
  }
  return undefined;
}

const AI_SEARCH_PATHS = [
  '/api/shop',
  '/api/quick',
  '/api/flash',
  '/api/image-intent',
  '/api/vision',
  '/api/audio-intent',
  '/api/intent',
  '/api/bundle',
];

function isAiSearchPath(path: string): boolean {
  const cleanPath = path.split('?')[0];
  return AI_SEARCH_PATHS.some((p) => cleanPath === p || cleanPath.startsWith(`${p}/`));
}

function buildRateLimitMessage(
  path: string,
  code: string | undefined,
  backendMessage: string | undefined,
  retryAfter?: number,
): string {
  const waitSec = retryAfter ?? 60;
  if (isAiSearchPath(path)) {
    if (code === 'RATE_LIMITED') {
      if (backendMessage && backendMessage.toLowerCase().includes('daily')) {
        return backendMessage;
      }
      return `You're searching fast! Please wait ~${waitSec}s before trying again (limit: 5 searches per minute).`;
    }
    return 'Our AI servers are experiencing heavy load. Please wait a minute and try again.';
  }
  return backendMessage?.trim() || `Too many attempts. Please wait ${waitSec}s and try again.`;
}

const DEFAULT_TIMEOUT_MS = 45_000;
const UPLOAD_TIMEOUT_MS = 60_000;
const TRANSIENT_STATUSES = new Set([502, 503, 504]);
const RETRY_DELAY_MS = 1_200;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchWithTimeout(
  path: string,
  init: RequestInit | undefined,
  timeoutMs: number,
): Promise<Response> {
  const controller = new AbortController();
  let timedOut = false;

  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  const externalSignal = init?.signal;
  const onExternalAbort = () => controller.abort();
  if (externalSignal) {
    if (externalSignal.aborted) {
      controller.abort();
    } else {
      externalSignal.addEventListener('abort', onExternalAbort, { once: true });
    }
  }

  try {
    return await fetch(path, { ...init, signal: controller.signal });
  } catch (err) {
    if (timedOut) {
      throw new ApiError(
        'Request timed out. Our servers may be waking up, please try again.',
        'TIMEOUT',
        504,
      );
    }
    if (err instanceof Error && err.name === 'AbortError') {
      throw new ApiError('Request was cancelled. Please try again.', 'ABORTED', 0);
    }
    throw new ApiError(
      'Unable to reach the server right now. Check your connection and try again.',
      'NETWORK_ERROR',
      0,
    );
  } finally {
    clearTimeout(timer);
    if (externalSignal) {
      externalSignal.removeEventListener('abort', onExternalAbort);
    }
  }
}

function authHeaders(): Record<string, string> {
  if (typeof window === 'undefined') return {};
  const token = localStorage.getItem('auth_token');
  return token ? { Authorization: `Bearer ${token}` } : {};
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };

  // Merge existing headers if any
  if (init?.headers) {
    const existingHeaders = new Headers(init.headers);
    existingHeaders.forEach((value, key) => {
      headers[key] = value;
    });
  }

  // Add JWT token if available
  Object.assign(headers, authHeaders());

  const method = (init?.method ?? 'GET').toUpperCase();
  const isIdempotentGet = method === 'GET';
  const maxAttempts = isIdempotentGet ? 2 : 1;

  let res!: Response;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    res = await fetchWithTimeout(path, { ...init, headers }, DEFAULT_TIMEOUT_MS);
    if (isIdempotentGet && attempt < maxAttempts && TRANSIENT_STATUSES.has(res.status)) {
      await sleep(RETRY_DELAY_MS);
      continue;
    }
    break;
  }

  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    const err = (
      data as {
        error?: {
          code?: string;
          message?: string;
          rawText?: string;
          retryAfterSeconds?: number;
        };
      }
    ).error;

    // Handle 401 cleanly without hard-reloading the page
    if (res.status === 401 && typeof window !== 'undefined') {
      localStorage.removeItem('auth_token');
      localStorage.removeItem('user');
      window.dispatchEvent(new Event('clickon:unauthorized'));
    }

    const retryAfterSeconds = res.status === 429 ? parseRetryAfter(res, err) : undefined;
    const fallbackMessage =
      res.status === 429
        ? buildRateLimitMessage(path, err?.code, err?.message, retryAfterSeconds)
        : TRANSIENT_STATUSES.has(res.status)
          ? 'The server is waking up. Please try again in a few seconds.'
          : 'Request failed';

    const message =
      res.status === 429
        ? buildRateLimitMessage(path, err?.code, err?.message, retryAfterSeconds)
        : (err?.message ?? fallbackMessage);

    throw new ApiError(
      message,
      err?.code ??
        (res.status === 429
          ? 'RATE_LIMITED'
          : TRANSIENT_STATUSES.has(res.status)
            ? 'SERVER_UNAVAILABLE'
            : 'UNKNOWN'),
      res.status,
      err?.rawText,
      retryAfterSeconds,
    );
  }
  return data as T;
}

export interface BundleResponse {
  bundle: Bundle;
  crossSell: Product[];
  cached: boolean;
}

export interface VisionResponse extends BundleResponse {
  intent: StructuredIntent;
}

export interface QuickResponse {
  categories: string[];
  rows: CategoryRow[];
  crossSell: Product[];
  unfulfilledComponents: string[];
  aiMeta?: AiMeta;
}

export interface FlashResponse {
  categories: string[];
  tiers: Record<TierName, BasketTier>;
  crossSell: Product[];
  unfulfilledComponents: string[];
  aiMeta?: AiMeta;
}

/** Combined smart-shop response: Quick rows + Flash tiers from one AI relevance pass. */
export interface ShopResponse {
  categories: string[];
  rows: CategoryRow[];
  tiers: Record<TierName, BasketTier>;
  crossSell: Product[];
  unfulfilledComponents: string[];
  cached: boolean;
  aiMeta?: AiMeta;
}

/** Image -> shopping intent + categories (Gemini Vision). */
export interface ImageIntentResponse {
  intent: string;
  categories: string[];
  aiMeta?: AiMeta;
}

export const api = {
  parseIntent(text: string) {
    return request<{ intent: StructuredIntent }>('/api/intent', {
      method: 'POST',
      body: JSON.stringify({ text }),
    });
  },

  generateBundle(text: string) {
    return request<BundleResponse>('/api/bundle', {
      method: 'POST',
      body: JSON.stringify({ text }),
    });
  },

  /** Quick mode: Category Grid with up to 5 best products per category. */
  quickMode(params: { intent?: string; categories?: string[] }) {
    return request<QuickResponse>('/api/quick', {
      method: 'POST',
      body: JSON.stringify(params),
    });
  },

  /** Flash mode: Budget/Balanced/Premium 3-tier baskets. */
  flashMode(params: { intent?: string; categories?: string[] }) {
    return request<FlashResponse>('/api/flash', {
      method: 'POST',
      body: JSON.stringify(params),
    });
  },

  /**
   * Smart shop: one call returns relevance-filtered, LLM-ranked Quick rows AND
   * Flash tiers. Preferred over quickMode/flashMode for text intents.
   */
  shop(params: { intent?: string; categories?: string[] }) {
    return request<ShopResponse>('/api/shop', {
      method: 'POST',
      body: JSON.stringify(params),
    });
  },

  listSmartBundles() {
    return request<{ smartBundles: SmartBundle[] }>('/api/smart-bundles');
  },

  /** Homepage module: personalized + trending + smart bundles in one call. */
  homepageFull(params: { lat?: number; lon?: number; pincode?: string; userId?: string; tz?: number }) {
    const qs = new URLSearchParams();
    if (typeof params.lat === 'number') qs.set('lat', String(params.lat));
    if (typeof params.lon === 'number') qs.set('lon', String(params.lon));
    if (params.pincode) qs.set('pincode', params.pincode);
    if (params.userId) qs.set('userId', params.userId);
    if (typeof params.tz === 'number') qs.set('tz', String(params.tz));
    const q = qs.toString();
    return request<HomepageFull>(`/api/homepage/full${q ? `?${q}` : ''}`);
  },

  getSmartBundle(id: string) {
    return request<{ smartBundle: SmartBundle; activeTier: string }>(
      `/api/smart-bundles/${encodeURIComponent(id)}`,
    );
  },

  crossSell(intent: StructuredIntent) {
    return request<{ crossSell: Product[] }>('/api/cross-sell', {
      method: 'POST',
      body: JSON.stringify({ intent }),
    });
  },

  checkout(items: Array<Product & { quantity?: number }>, paymentMethod?: string) {
    return request<{ order: Order }>('/api/checkout', {
      method: 'POST',
      body: JSON.stringify({ items, paymentMethod }),
    });
  },

  /** Image -> intent -> bundle (multipart, so no JSON Content-Type). */
  async vision(file: File): Promise<VisionResponse> {
    const form = new FormData();
    form.append('image', file);
    const res = await fetchWithTimeout(
      '/api/vision',
      { method: 'POST', headers: authHeaders(), body: form },
      UPLOAD_TIMEOUT_MS,
    );
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const err = (data as { error?: { code?: string; message?: string; retryAfterSeconds?: number } }).error;
      const retryAfterSeconds = res.status === 429 ? parseRetryAfter(res, err) : undefined;
      throw new ApiError(
        res.status === 429
          ? buildRateLimitMessage('/api/vision', err?.code, err?.message, retryAfterSeconds)
          : (err?.message ??
              (TRANSIENT_STATUSES.has(res.status)
                ? 'The server is waking up. Please try again in a few seconds.'
                : 'Vision failed')),
        err?.code ??
          (res.status === 429
            ? 'RATE_LIMITED'
            : TRANSIENT_STATUSES.has(res.status)
              ? 'SERVER_UNAVAILABLE'
              : 'UNKNOWN'),
        res.status,
        undefined,
        retryAfterSeconds,
      );
    }
    return data as VisionResponse;
  },

  /**
   * Image -> shopping intent + categories via Gemini Vision (multipart, so no
   * JSON Content-Type). The returned categories feed the same `/api/shop`
   * pipeline used by text/voice intents.
   */
  async imageIntent(file: File): Promise<ImageIntentResponse> {
    const form = new FormData();
    form.append('image', file);
    const res = await fetchWithTimeout(
      '/api/image-intent',
      { method: 'POST', headers: authHeaders(), body: form },
      UPLOAD_TIMEOUT_MS,
    );
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const err = (data as { error?: { code?: string; message?: string; retryAfterSeconds?: number } }).error;
      const retryAfterSeconds = res.status === 429 ? parseRetryAfter(res, err) : undefined;
      throw new ApiError(
        res.status === 429
          ? buildRateLimitMessage('/api/image-intent', err?.code, err?.message, retryAfterSeconds)
          : (err?.message ??
              (TRANSIENT_STATUSES.has(res.status)
                ? 'The server is waking up. Please try again in a few seconds.'
                : 'Image analysis failed')),
        err?.code ??
          (res.status === 429
            ? 'RATE_LIMITED'
            : TRANSIENT_STATUSES.has(res.status)
              ? 'SERVER_UNAVAILABLE'
              : 'UNKNOWN'),
        res.status,
        undefined,
        retryAfterSeconds,
      );
    }
    return data as ImageIntentResponse;
  },

  /** Audio clip -> recognized text (server fallback path). */
  async audioIntent(blob: Blob, durationMs: number): Promise<{ recognizedText: string }> {
    const form = new FormData();
    form.append('audio', blob, 'clip.webm');
    form.append('durationMs', String(durationMs));
    const res = await fetchWithTimeout(
      '/api/audio-intent',
      { method: 'POST', headers: authHeaders(), body: form },
      UPLOAD_TIMEOUT_MS,
    );
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const err = (data as { error?: { code?: string; message?: string; retryAfterSeconds?: number } }).error;
      const retryAfterSeconds = res.status === 429 ? parseRetryAfter(res, err) : undefined;
      throw new ApiError(
        res.status === 429
          ? buildRateLimitMessage('/api/audio-intent', err?.code, err?.message, retryAfterSeconds)
          : (err?.message ??
              (TRANSIENT_STATUSES.has(res.status)
                ? 'The server is waking up. Please try again in a few seconds.'
                : 'Audio failed')),
        err?.code ??
          (res.status === 429
            ? 'RATE_LIMITED'
            : TRANSIENT_STATUSES.has(res.status)
              ? 'SERVER_UNAVAILABLE'
              : 'UNKNOWN'),
        res.status,
        undefined,
        retryAfterSeconds,
      );
    }
    return data as { recognizedText: string };
  },

  // Orders
  getOrders() {
    return request<{ orders: Order[] }>('/api/orders');
  },

  getOrder(id: string) {
    return request<{ order: Order }>(`/api/orders/${encodeURIComponent(id)}`);
  },
};

// Auth API
export interface AuthResponse {
  token: string;
  user: {
    id: string;
    email: string;
    username?: string;
    displayName?: string;
    profilePicture?: string;
    authProvider: string;
    isGuest?: boolean;
    isDemo?: boolean;
    createdAt: string;
  };
}

export interface UserProfile {
  id: string;
  email: string;
  username?: string;
  displayName?: string;
  profilePicture?: string;
  authProvider: string;
  isGuest?: boolean;
  isDemo?: boolean;
  createdAt: string;
}

export const authApi = {
  signup(email: string, password: string, username: string) {
    return request<AuthResponse>('/api/auth/signup', {
      method: 'POST',
      body: JSON.stringify({ email, password, username }),
    });
  },

  login(email: string, password: string) {
    return request<AuthResponse>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
  },

  guestLogin() {
    return request<AuthResponse>('/api/auth/guest', {
      method: 'POST',
    });
  },

  getProfile() {
    return request<UserProfile>('/api/auth/me');
  },
};
