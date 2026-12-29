/**
 * Fixed-window limits held in memory. On serverless platforms this is per
 * instance, so it is a best-effort guard; the daily cap bounds spend per
 * instance. Use a shared store (e.g. Upstash) if distributed limits are needed.
 */
type Window = { count: number; resetAt: number };
const buckets = new Map<string, Window>();

export function take(key: string, limit: number, windowMs: number, now = Date.now()): { ok: boolean; retryAfter: number } {
  if (buckets.size > 5000) {
    for (const [k, w] of buckets) if (w.resetAt <= now) buckets.delete(k);
  }
  const w = buckets.get(key);
  if (!w || w.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { ok: true, retryAfter: 0 };
  }
  if (w.count >= limit) return { ok: false, retryAfter: Math.ceil((w.resetAt - now) / 1000) };
  w.count += 1;
  return { ok: true, retryAfter: 0 };
}

/** A limit from the environment. An empty, zero or malformed value gives the default, since a NaN limit never blocks anyone. */
export function limitFromEnv(value: string | undefined, fallback: number): number {
  const n = Number(value);
  return Number.isInteger(n) && n > 0 ? n : fallback;
}

export function clientKey(headers: Headers): string {
  const fwd = headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return fwd || headers.get("x-real-ip") || "anonymous";
}

export function _resetForTests() {
  buckets.clear();
}
