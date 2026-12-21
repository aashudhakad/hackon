import { Request, Response, NextFunction } from 'express';
import { getRedis } from '../config/redis';
import { logger } from '../config/logger';
import { AppError } from '../errors';

export type RateLimitKeyMode = 'ip' | 'userOrIp';

export interface RateLimitOptions {
  /** Namespace prefix so multiple limiters on one route do not collide. */
  name: string;
  /** Time window in milliseconds. */
  windowMs: number;
  /** Maximum requests allowed within `windowMs`. */
  maxRequests: number;
  /** Identifier mode: client IP or authenticated userId falling back to IP. */
  keyMode?: RateLimitKeyMode;
  /** Optional custom message when throttled. */
  message?: string;
}

/**
 * Atomic Redis Lua script:
 *  - INCR the counter key
 *  - On first increment (count == 1) or missing TTL (pttl < 0), set PEXPIRE
 *  - Return { count, pttlMs }
 * Eliminates TOCTOU races and prevents immortal keys on crash.
 */
const ATOMIC_INCR_SCRIPT = `
local current = redis.call('INCR', KEYS[1])
local pttl = redis.call('PTTL', KEYS[1])
if current == 1 or pttl < 0 then
  redis.call('PEXPIRE', KEYS[1], ARGV[1])
  pttl = tonumber(ARGV[1])
end
return { current, pttl }
`;

interface MemoryEntry {
  count: number;
  resetAt: number;
}

const MAX_MEMORY_KEYS = 5_000;
const memoryStore = new Map<string, MemoryEntry>();
let lastSweepAt = 0;

function sweepExpired(now: number): void {
  if (now - lastSweepAt < 30_000 && memoryStore.size < MAX_MEMORY_KEYS) return;
  lastSweepAt = now;
  for (const [k, entry] of memoryStore.entries()) {
    if (entry.resetAt <= now) {
      memoryStore.delete(k);
    }
  }
  // Hard cap: evict oldest keys if still above MAX_MEMORY_KEYS (Map preserves insertion order).
  if (memoryStore.size >= MAX_MEMORY_KEYS) {
    const excess = memoryStore.size - MAX_MEMORY_KEYS + 1;
    let removed = 0;
    for (const k of memoryStore.keys()) {
      memoryStore.delete(k);
      removed += 1;
      if (removed >= excess) break;
    }
  }
}

function consumeMemory(key: string, windowMs: number): { count: number; pttlMs: number } {
  const now = Date.now();
  sweepExpired(now);

  const existing = memoryStore.get(key);
  if (!existing || existing.resetAt <= now) {
    const resetAt = now + windowMs;
    memoryStore.set(key, { count: 1, resetAt });
    return { count: 1, pttlMs: windowMs };
  }

  existing.count += 1;
  return { count: existing.count, pttlMs: Math.max(0, existing.resetAt - now) };
}

async function consumeRedis(key: string, windowMs: number): Promise<{ count: number; pttlMs: number } | null> {
  const redis = getRedis();
  if (!redis || redis.status !== 'ready') return null;

  try {
    const result = (await redis.eval(ATOMIC_INCR_SCRIPT, 1, key, String(windowMs))) as [number, number];
    if (!Array.isArray(result) || result.length < 2) return null;
    const count = Number(result[0]);
    const pttlMs = Math.max(0, Number(result[1]));
    return Number.isFinite(count) ? { count, pttlMs } : null;
  } catch (err) {
    logger.warn('Rate limiter Redis error; falling back to in-memory store', {
      error: (err as Error).message,
    });
    return null;
  }
}

function clientIp(req: Request): string {
  // Rely strictly on Express's req.ip (backed by `app.set('trust proxy', 1)`).
  return req.ip || req.socket.remoteAddress || 'unknown';
}

function resolveKey(req: Request, options: RateLimitOptions): string {
  const ip = clientIp(req);
  const authUser = (req as Request & { user?: { userId?: string } }).user;
  if (options.keyMode === 'userOrIp' && authUser?.userId) {
    return `rl:${options.name}:user:${authUser.userId}`;
  }
  return `rl:${options.name}:ip:${ip}`;
}

/**
 * Atomic, fail-closed rate limiting middleware.
 * Uses Redis Lua script when available and automatically falls back to a
 * bounded in-memory Map when Redis is offline or unreachable.
 */
export function rateLimit(options: RateLimitOptions) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const key = resolveKey(req, options);
      const result = (await consumeRedis(key, options.windowMs)) ?? consumeMemory(key, options.windowMs);

      const remaining = Math.max(0, options.maxRequests - result.count);
      const resetEpochSeconds = Math.ceil((Date.now() + result.pttlMs) / 1000);
      const retryAfterSeconds = Math.max(1, Math.ceil(result.pttlMs / 1000));

      res.setHeader('X-RateLimit-Limit', String(options.maxRequests));
      res.setHeader('X-RateLimit-Remaining', String(remaining));
      res.setHeader('X-RateLimit-Reset', String(resetEpochSeconds));

      if (result.count > options.maxRequests) {
        res.setHeader('Retry-After', String(retryAfterSeconds));
        next(
          new AppError(
            options.message ?? 'Too many requests. Please wait a moment and try again.',
            429,
            'RATE_LIMITED',
            { retryAfterSeconds },
          ),
        );
        return;
      }

      next();
    } catch (err) {
      next(err);
    }
  };
}

// --- Preconfigured limiters ---

// AI endpoints: 5 req/min per user/IP + 40 req/24h per IP (so rotating accounts can't bypass).
export const aiMinuteRateLimit = rateLimit({
  name: 'ai-min',
  windowMs: 60 * 1000,
  maxRequests: 5,
  keyMode: 'userOrIp',
  message: 'Rate limit exceeded (5 searches per minute). Please wait a moment and try again.',
});

export const aiDailyIpRateLimit = rateLimit({
  name: 'ai-day-ip',
  windowMs: 24 * 60 * 60 * 1000,
  maxRequests: 40,
  keyMode: 'ip',
  message: 'Daily search limit reached for this network. Please try again later.',
});

// Auth endpoints
export const signupRateLimit = rateLimit({
  name: 'auth-signup',
  windowMs: 60 * 60 * 1000,
  maxRequests: 5,
  keyMode: 'ip',
});

export const loginRateLimit = rateLimit({
  name: 'auth-login',
  windowMs: 15 * 60 * 1000,
  maxRequests: 10,
  keyMode: 'ip',
});

export const guestAuthRateLimit = rateLimit({
  name: 'auth-guest',
  windowMs: 60 * 60 * 1000,
  maxRequests: 5,
  keyMode: 'ip',
  message: 'Too many guest demo sessions started. Please try again later.',
});

export const oauthRateLimit = rateLimit({
  name: 'auth-oauth',
  windowMs: 15 * 60 * 1000,
  maxRequests: 20,
  keyMode: 'ip',
});

// Homepage & deterministic catalog endpoints
export const homepageRateLimit = rateLimit({
  name: 'homepage',
  windowMs: 60 * 1000,
  maxRequests: 30,
  keyMode: 'ip',
});

export const crossSellRateLimit = rateLimit({
  name: 'cross-sell',
  windowMs: 60 * 1000,
  maxRequests: 30,
  keyMode: 'userOrIp',
});

// Checkout & orders
export const checkoutRateLimit = rateLimit({
  name: 'checkout',
  windowMs: 15 * 60 * 1000,
  maxRequests: 10,
  keyMode: 'userOrIp',
});

export const ordersRateLimit = rateLimit({
  name: 'orders',
  windowMs: 60 * 1000,
  maxRequests: 60,
  keyMode: 'userOrIp',
});
