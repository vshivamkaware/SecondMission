/**
 * A small in-memory sliding-window limiter for actions that can be abused: registering accounts, sending invites,
 * posting roles. It is per server process, which is right for this single-node app; a larger deployment would back it
 * with a shared store. The clock is injectable so tests do not have to wait.
 */

const buckets = new Map<string, number[]>();

export interface RateResult {
  allowed: boolean;
  /** Seconds until one more attempt would be allowed. 0 when allowed. */
  retryAfterSeconds: number;
}

/** Records an attempt and says whether it is within `limit` attempts per `windowMs`. A refused attempt is not recorded. */
export function rateLimit(key: string, limit: number, windowMs: number, now = Date.now()): RateResult {
  if (process.env.SECONDMISSION_DISABLE_RATE_LIMITS === "1") return { allowed: true, retryAfterSeconds: 0 };
  const recent = (buckets.get(key) ?? []).filter((t) => now - t < windowMs);
  if (recent.length >= limit) {
    buckets.set(key, recent);
    return { allowed: false, retryAfterSeconds: Math.max(1, Math.ceil((recent[0] + windowMs - now) / 1000)) };
  }
  recent.push(now);
  buckets.set(key, recent);
  return { allowed: true, retryAfterSeconds: 0 };
}

export function resetRateLimits(): void {
  buckets.clear();
}

export const HOUR = 3_600_000;
export const DAY = 86_400_000;

/** Best-effort client key from standard proxy headers; "local" when there are none (development). */
export function clientKey(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || request.headers.get("x-real-ip") || "local";
}
