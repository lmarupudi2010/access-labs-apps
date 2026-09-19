import { createClientFromRequest } from 'npm:@base44/sdk@0.8.44';
import { checkBookAccess } from '../../shared/entitlements.ts';
import { secrets } from 'base44:runtime';

// Default shared secret used to sign short-lived read-along tokens. The owner
// can override it with the READ_ALONG_SHARED_SECRET env var (dashboard secrets).
const DEFAULT_SECRET = 'ALABS-RA-GATE-2026-Jcd-_IZacYrHtCCvc1MRd-U-sPGa7aoQ';

// HMAC-SHA256(secret, message) -> lowercase hex, via Web Crypto SubtleCrypto.
async function hmacHex(secret, message) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(message));
  return Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function getSharedSecret() {
  try {
    const s = secrets.get('READ_ALONG_SHARED_SECRET');
    if (s) return s;
  } catch {
    /* not set — fall back to constant */
  }
  return DEFAULT_SECRET;
}

// Mints a short-lived gated token for a book's external read-along page.
// Contract (must match the proxy-side serveReadAlong gate):
//   - verifyBookAccess entitlement first; no entitlement -> 403 { error: "no_entitlement" }
//   - u = decoded `u` query param from readAlongUrl (the plain https storage URL)
//   - userId = authenticated user id; "anon" only for free books with no session
//   - expiry = epoch seconds + 1800 (30 min)
//   - hmacHex = HMAC-SHA256(secret, `${u}|${userId}|${expiry}`) lowercase hex
//   - token = `${userId}.${expiry}.${hmacHex}`
//   - url = readAlongUrl + "&t=" + encodeURIComponent(token)
export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(() => null);
    const body = await req.json().catch(() => ({}));
    const bookId = body.bookId;
    if (!bookId) return Response.json({ error: 'bookId required' }, { status: 400 });

    const access = await checkBookAccess(base44, user, bookId);
    if (!access.hasAccess) {
      return Response.json({ error: 'no_entitlement' }, { status: 403 });
    }
    const book = access.book;
    const readAlongUrl = book.readAlongUrl;
    if (!readAlongUrl) {
      return Response.json({ error: 'no_read_along_url' }, { status: 400 });
    }

    // Extract the decoded `u` parameter (the plain https storage URL).
    let u;
    try {
      const urlObj = new URL(readAlongUrl);
      u = urlObj.searchParams.get('u'); // URLSearchParams already decodes once
    } catch {
      u = null;
    }
    if (!u) {
      return Response.json({ error: 'missing_u_parameter' }, { status: 400 });
    }

    const userId = user ? user.id : 'anon';
    const expiry = Math.floor(Date.now() / 1000) + 1800; // 30 minutes
    const message = `${u}|${userId}|${expiry}`;
    const secret = getSharedSecret();
    const hmac = await hmacHex(secret, message);
    const token = `${userId}.${expiry}.${hmac}`;
    const url = `${readAlongUrl}&t=${encodeURIComponent(token)}`;

    return Response.json({ token, url });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}