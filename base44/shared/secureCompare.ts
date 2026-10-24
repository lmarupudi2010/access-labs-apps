// Constant-time equality for secrets and signatures (webhook shared secrets,
// HMAC digests). Both values are hashed to a fixed 32-byte SHA-256 digest
// first, so the comparison never short-circuits on the first differing byte
// and its duration does not depend on where the two values differ — nor on
// their lengths. Shared by the intake webhook and the Stripe webhook.

export async function secureEquals(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  if (a.length === 0 || b.length === 0) return false;
  const encoder = new TextEncoder();
  const [digestA, digestB] = await Promise.all([
    crypto.subtle.digest('SHA-256', encoder.encode(a)),
    crypto.subtle.digest('SHA-256', encoder.encode(b)),
  ]);
  const left = new Uint8Array(digestA);
  const right = new Uint8Array(digestB);
  let diff = 0;
  for (let i = 0; i < left.length; i++) diff |= left[i] ^ right[i];
  return diff === 0;
}