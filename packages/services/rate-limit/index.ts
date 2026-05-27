import { env } from "../env";

/**
 * Pluggable store for the rate limiter. `consume` returns `true` if the
 * caller is within the limit (and increments the counter); `false` if they
 * have exceeded it. Implementations MUST be safe to call concurrently.
 *
 * In-memory implementation is fine for single-instance / dev. Multi-instance
 * production MUST set REDIS_URL so the limiter shares counters across nodes.
 */
export interface RateLimitStore {
  consume(key: string, limit: number, windowMs: number): boolean | Promise<boolean>;
}

interface Bucket {
  count: number;
  resetAt: number;
}

/**
 * Fixed-window in-memory rate limiter. Counts are kept in a Map; expired
 * entries are swept lazily so the map can't grow unbounded.
 */
export class InMemoryRateLimitStore implements RateLimitStore {
  private store = new Map<string, Bucket>();
  private lastSweep = Date.now();

  consume(key: string, limit: number, windowMs: number): boolean {
    const now = Date.now();
    this.maybeSweep(now);

    const bucket = this.store.get(key);
    if (!bucket || bucket.resetAt <= now) {
      this.store.set(key, { count: 1, resetAt: now + windowMs });
      return true;
    }
    if (bucket.count >= limit) return false;
    bucket.count += 1;
    return true;
  }

  /** Drop expired buckets occasionally so the map can't grow unbounded. */
  private maybeSweep(now: number): void {
    if (now - this.lastSweep < 60_000) return;
    this.lastSweep = now;
    for (const [key, bucket] of this.store) {
      if (bucket.resetAt <= now) this.store.delete(key);
    }
  }
}

/**
 * Redis-backed fixed-window limiter using INCR + PEXPIRE. Atomic enough for
 * fairness at modest QPS; for very high QPS upgrade to a Lua script or
 * sliding-window algorithm. Lazy-loads the `ioredis` package so the
 * dependency is only required when REDIS_URL is set.
 */
export class RedisRateLimitStore implements RateLimitStore {
  private clientPromise: Promise<{
    incr: (key: string) => Promise<number>;
    pexpire: (key: string, ms: number) => Promise<number>;
  }> | null = null;

  constructor(private readonly url: string) {}

  private async client() {
    if (this.clientPromise) return this.clientPromise;
    this.clientPromise = (async () => {
      let RedisLib: unknown;
      try {
        // Dynamic so the dep is optional. Install `ioredis` to enable.
        // The variable indirection keeps tsc from trying to resolve types
        // for a package the workspace may not declare.
        const moduleName = "ioredis";
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const mod: any = await import(/* webpackIgnore: true */ moduleName);
        RedisLib = mod.default ?? mod;
      } catch {
        throw new Error(
          "REDIS_URL is set but the `ioredis` package is not installed. " +
            "Install it in the services workspace to enable distributed rate limiting.",
        );
      }
      const Ctor = RedisLib as new (url: string) => {
        incr: (key: string) => Promise<number>;
        pexpire: (key: string, ms: number) => Promise<number>;
      };
      return new Ctor(this.url);
    })();
    return this.clientPromise;
  }

  async consume(key: string, limit: number, windowMs: number): Promise<boolean> {
    const c = await this.client();
    const count = await c.incr(key);
    if (count === 1) await c.pexpire(key, windowMs);
    return count <= limit;
  }
}

/**
 * Pick the store based on env. Falls back to in-memory with a one-time
 * warning when running prod-like without REDIS_URL — that combination means
 * every replica has its own counters and the user-facing protection is
 * weaker than it looks.
 */
function selectStore(): RateLimitStore {
  if (env.REDIS_URL) return new RedisRateLimitStore(env.REDIS_URL);
  // `process.env.NODE_ENV` is typed narrowly by @types/node; widen via String()
  // so we can also detect Formcraft's non-standard "prod" alias alongside the
  // conventional "production".
  const nodeEnv = String(process.env.NODE_ENV ?? "");
  const isProdLike = nodeEnv === "prod" || nodeEnv === "production";
  if (isProdLike) {
    // eslint-disable-next-line no-console
    console.warn(
      "[rate-limit] REDIS_URL is not set in a production-like environment. " +
        "Falling back to in-memory store; counters are per-replica and reset on restart.",
    );
  }
  return new InMemoryRateLimitStore();
}

/**
 * Singleton facade used by the tRPC `rateLimit(...)` middleware. Wraps any
 * store implementation; `consume` is always awaited so the in-mem and Redis
 * paths share a single async surface.
 */
class RateLimiter {
  private store: RateLimitStore;
  constructor(store: RateLimitStore = selectStore()) {
    this.store = store;
  }

  async consume(key: string, limit: number, windowMs: number): Promise<boolean> {
    const result = this.store.consume(key, limit, windowMs);
    return typeof result === "boolean" ? result : await result;
  }
}

export const rateLimiter = new RateLimiter();
export default RateLimiter;
