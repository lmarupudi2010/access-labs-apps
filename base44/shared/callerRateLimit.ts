// Per-identity rate limit for AI-generating endpoints (LLM/TTS), which cost
// integration credits on every call.
//
// The key is always a server-derived identity (the authenticated user id) —
// never a client-supplied header such as X-Forwarded-For, which a script can
// rotate on every request to reset its own bucket.
//
// In-memory and isolate-scoped: it survives warm invocations and is lost on
// cold start, which is enough to stop scripted credit drain.

const buckets = new Map<string, { windowStart: number; count: number }>();

export function checkCallerRateLimit(
  key: string,
  { prefix, windowMs, max }: { prefix: string; windowMs: number; max: number }
): boolean {
  if (!key) return false;
  const bucketKey = `${prefix}:${key}`;
  const now = Date.now();
  const bucket = buckets.get(bucketKey);
  if (!bucket || now - bucket.windowStart > windowMs) {
    buckets.set(bucketKey, { windowStart: now, count: 1 });
    return true;
  }
  bucket.count += 1;
  return bucket.count <= max;
}