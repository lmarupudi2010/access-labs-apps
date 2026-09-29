// Per-identity rate limit for AI-generating endpoints (LLM/TTS), which cost
// integration credits on every call.
//
// The key is always a server-derived identity (the authenticated user id) —
// never a client-supplied header such as X-Forwarded-For, which a script can
// rotate on every request to reset its own bucket.
//
// Counters are persisted (RateLimitCounter, written with the service role and
// not reachable from the client), because invocations are not guaranteed to
// share a warm isolate: a purely in-memory bucket resets on every cold start
// and therefore cannot cap a scripted caller. A small in-memory bucket is kept
// as an additional per-isolate check and as the fallback if the durable
// counter cannot be read or written — a transient storage error must not take
// the feature down for real users.

const buckets = new Map<string, { windowStart: number; count: number }>();

function checkMemory(bucketKey: string, windowMs: number, max: number): boolean {
  const now = Date.now();
  const bucket = buckets.get(bucketKey);
  if (!bucket || now - bucket.windowStart > windowMs) {
    buckets.set(bucketKey, { windowStart: now, count: 1 });
    return true;
  }
  bucket.count += 1;
  return bucket.count <= max;
}

export async function checkCallerRateLimit(
  base44: any,
  key: string,
  { prefix, windowMs, max }: { prefix: string; windowMs: number; max: number }
): Promise<boolean> {
  if (!key) return false;
  const bucketKey = `${prefix}:${key}`;
  const inMemory = checkMemory(bucketKey, windowMs, max);
  const now = Date.now();

  try {
    const rows = await base44.asServiceRole.entities.RateLimitCounter.filter({ key: bucketKey }, null, 1);
    const row = rows && rows[0];
    if (!row || now - Number(row.windowStart || 0) > windowMs) {
      const fresh = { key: bucketKey, windowStart: now, count: 1 };
      if (row) await base44.asServiceRole.entities.RateLimitCounter.update(row.id, fresh);
      else await base44.asServiceRole.entities.RateLimitCounter.create(fresh);
      return true;
    }
    const count = Number(row.count || 0) + 1;
    await base44.asServiceRole.entities.RateLimitCounter.update(row.id, { count });
    return count <= max && inMemory;
  } catch {
    return inMemory;
  }
}