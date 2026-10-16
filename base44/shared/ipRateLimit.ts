// Rate limiting for the unauthenticated public forms, where there is no user
// identity to key on. The bucket key is a hash of the caller's IP address —
// never the raw address, so no PII is stored — combined with the form prefix.
//
// The address is taken from the platform's own connection headers, with
// X-Forwarded-For read from the RIGHT (the hop the platform proxy appended)
// rather than the left, which a caller can prepopulate.
//
// Counters live in the durable RateLimitCounter entity (written with the
// service role) because invocations may not share a warm isolate; an
// in-memory bucket acts as a per-isolate backstop and as the fallback if the
// durable counter cannot be read or written.

const buckets = new Map<string, { windowStart: number; count: number }>();

function clientIp(req: Request): string {
  const headers = req.headers;
  // Only the platform-injected connection header is trusted as a direct
  // client address; x-real-ip and x-client-ip are ordinary client-supplied
  // headers a script can rotate to bypass the per-IP cap, so they are not
  // used. Without cf-connecting-ip we fall back to the rightmost
  // X-Forwarded-For hop (the one the platform proxy appended).
  const direct = headers.get("cf-connecting-ip");
  if (direct) return direct.trim();
  const forwarded = headers.get("x-forwarded-for");
  if (forwarded) {
    const parts = forwarded.split(",").map((p) => p.trim()).filter(Boolean);
    if (parts.length) return parts[parts.length - 1];
  }
  return "unknown";
}

async function hashKey(value: string): Promise<string> {
  try {
    const bytes = new TextEncoder().encode(`ala-limit:${value}`);
    const digest = await crypto.subtle.digest("SHA-256", bytes);
    return Array.from(new Uint8Array(digest))
      .slice(0, 12)
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  } catch {
    // Non-crypto fallback — still one-way enough to avoid storing the address.
    let hash = 5381;
    for (let i = 0; i < value.length; i += 1) hash = ((hash << 5) + hash + value.charCodeAt(i)) | 0;
    return (hash >>> 0).toString(16);
  }
}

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

export async function checkIpRateLimit(
  base44: any,
  req: Request,
  { prefix, windowMs, max }: { prefix: string; windowMs: number; max: number }
): Promise<boolean> {
  const bucketKey = `${prefix}:ip:${await hashKey(clientIp(req))}`;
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