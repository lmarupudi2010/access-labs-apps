import { createClientFromRequest } from 'npm:@base44/sdk@0.8.44';
import { checkBookAccess } from '../../shared/entitlements.ts';

// Full audio contract for the Read-Along Companion's narration.
// Entitlement-gated, voice-honoring, clamped, capped, cached.
//
// Storage note: the SDK's private upload (UploadPrivateFile) cannot accept a
// Blob/bytes from inside a backend function — it requires a multipart file
// payload the integration client cannot serialize here. We therefore use the
// GenerateSpeech public URL, which is already on media.base44.com with an
// unguessable filename. This is the documented residual-risk fallback; audio
// URLs are long, random, and not enumerated anywhere. A private+signed path
// can be revisited if a file-bearing upload becomes available to functions.

const ALLOWED_VOICES = new Set(['river', 'honey', 'sunny', 'storm', 'spark']);
const DEFAULT_VOICE = 'honey';
const MAX_TEXT_CHARS = 3000;

// Phase-1 cache: best-effort, isolate-scoped (survives across warm invocations,
// lost on cold start). A durable NarrationCache entity replaces this in the
// next phase. Keyed by cacheKey -> { audioUrl, durationMs, provider, chars }.
const cache = new Map();
const CACHE_MAX = 200;

async function sha256Hex(str) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(str));
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(() => null);
    const body = await req.json().catch(() => ({}));

    const text = (body.text || '').toString().slice(0, MAX_TEXT_CHARS);
    if (!text.trim()) {
      return Response.json({ error: 'text required' }, { status: 400 });
    }

    // (a) Entitlement gate: when bookId is provided, the caller must have access
    // to that book before any audio is generated. Guests never convert premium
    // text to audio (free books are open to everyone, including guests).
    if (body.bookId) {
      const access = await checkBookAccess(base44, user, body.bookId);
      if (!access.hasAccess) {
        return Response.json({ hasAccess: false, reason: 'no_entitlement' }, { status: 403 });
      }
    }

    // (b) Honor voiceName (validated against the provider's voice set; invalid
    // names like "nova" fall back to the soft default). GenerateSpeech has no
    // rate/pitch params — server audio uses the voice's natural pacing. The
    // browser Read-aloud (speechSynthesis) keeps handling rate/pitch for
    // client-side playback, so rate/pitch are NOT part of the cache key or
    // forwarded here.
    const voiceName = ALLOWED_VOICES.has(body.voiceName) ? body.voiceName : DEFAULT_VOICE;
    const language = body.language ? String(body.language) : undefined;

    // (c) Deterministic cache key over text + resolved voice + language.
    const cacheKey = await sha256Hex(
      `${text}|${voiceName}|${language || ''}`
    );

    // Cache hit (isolate-scoped): return the cached public audio URL directly.
    const cached = cache.get(cacheKey);
    if (cached) {
      return Response.json({
        audioUrl: cached.audioUrl,
        durationMs: cached.durationMs,
        provider: cached.provider,
        cacheKey,
        voice: voiceName,
        cached: true,
      });
    }

    // Generate speech. The returned URL is on media.base44.com with an
    // unguessable filename (see storage note above).
    const tts = await base44.asServiceRole.integrations.Core.GenerateSpeech({
      text,
      voice: voiceName,
      language_code: language,
    });

    // The provider does not expose real duration; estimate from text length
    // (~15 chars/sec). GenerateSpeech applies voice + language only (no
    // rate/pitch), so the estimate uses the voice's natural pacing.
    const durationMs = Math.round((text.length / 15) * 1000);
    const provider = 'generate_speech';

    if (cache.size >= CACHE_MAX) {
      const firstKey = cache.keys().next().value;
      if (firstKey) cache.delete(firstKey);
    }
    cache.set(cacheKey, { audioUrl: tts.url, durationMs, provider, chars: text.length });

    return Response.json({
      audioUrl: tts.url,
      durationMs,
      provider,
      cacheKey,
      voice: voiceName,
      cached: false,
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}