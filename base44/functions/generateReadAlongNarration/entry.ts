import { createClientFromRequest } from 'npm:@base44/sdk@0.8.49';
import { internalError } from "../../shared/internalError.ts";
import { checkBookAccess } from '../../shared/entitlements.ts';
import { checkCallerRateLimit } from '../../shared/callerRateLimit.ts';
import { stripHtml, estimateTimings, toMsTimings, synthesize } from '../../shared/narrationSpeech.ts';

// Full audio contract for the Read-Along Companion's narration.
// Requires a signed-in caller (TTS is a paid integration), rate-limited per
// identity, entitlement-gated, voice-honoring, clamped, capped, cached.
// Produces word-level timings (proportional, aligned to audio duration) and
// persists audio + timings to the ReadAlongTiming entity keyed by book+page+
// voice, so subsequent plays read from cache without regeneration.

const ALLOWED_VOICES = new Set(['river', 'honey', 'sunny', 'storm', 'spark']);
const DEFAULT_VOICE = 'honey';
const MAX_TEXT_CHARS = 3000;

// Speech for a page (which service voices which language, and how) lives in
// shared/narrationSpeech.ts, so the on-demand path and the book backfill record
// exactly the same audio.

// Isolate-scoped cache (survives warm invocations, lost on cold start).
const cache = new Map();
const CACHE_MAX = 200;

// Per-identity rate limit window/cap (enforced by the shared
// checkCallerRateLimit helper). Caps scripted credit drain: narration text is
// server-resolved and cached, so legitimate reading stays well under the limit.
const RATE_LIMIT_WINDOW_MS = 5 * 60 * 1000;
const RATE_LIMIT_MAX = 30;

// stripHtml, the sentence splitter, the timing estimator and synthesize all
// come from shared/narrationSpeech.ts.

function normalizeWs(s) {
  return (s || '').replace(/\s+/g, ' ').trim();
}

async function sha256Hex(str) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(str));
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}



// Parse the stored ms-based timing_data back into second-based word timings.
function parseWordTimings(json) {
  let arr = null;
  try {
    arr = typeof json === 'string' ? JSON.parse(json) : json;
  } catch {
    return null;
  }
  if (!Array.isArray(arr)) return null;
  return arr
    .map((x) => ({
      word: String(x.word || ''),
      start: (Number(x.startMs) || 0) / 1000,
      end: (Number(x.endMs) || 0) / 1000,
    }))
    .filter((x) => Number.isFinite(x.start) && Number.isFinite(x.end));
}



export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(() => null);
    const body = await req.json().catch(() => ({}));

    // AI narration is a paid integration. A signed-in caller is capped per
    // identity; a reader who reached the book from a printed QR holds the
    // site's free-week guest pass instead, and is capped per pass. Everyone
    // else is refused before any work is done. The bucket key is never a
    // forwarding header, which a script can rotate to reset its own bucket.
    const guestPassToken = typeof body.guestPassToken === 'string' ? body.guestPassToken.slice(0, 200) : '';
    // A signed-out visitor may hear a free trial book. The bucket is the book,
    // never a header a script can rotate. Paid generation still needs a sign-in
    // or a guest pass.
    const requestedBookId = typeof body.bookId === 'string' ? body.bookId : '';
    const bucket = user
      ? user.id
      : guestPassToken
        ? `guest:${await sha256Hex(guestPassToken)}`
        : requestedBookId
          ? `anon:${requestedBookId}`
          : '';
    if (!bucket) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }
    // Signed-out visitors may hear the three free trial books. Saved audio is
    // used first; if none is saved, narration may be generated for that free
    // book only. A paid book still needs a sign-in or a guest pass.
    let cacheOnly = !user && !guestPassToken;
    if (!(await checkCallerRateLimit(base44, bucket, { prefix: 'narration', windowMs: RATE_LIMIT_WINDOW_MS, max: RATE_LIMIT_MAX }))) {
      return Response.json({ error: 'rate_limited' }, { status: 429 });
    }

    // Resolve book/page identity from the request. The narration text is
    // derived server-side from the trusted BookPage record (or verified
    // against the Book's storyText fallback) — client-supplied text is never
    // trusted for cache writes, so the shared ReadAlongTiming cache cannot be
    // poisoned with attacker-chosen content.
    let bookId = body.bookId || null;
    const bookPageId = body.bookPageId || null;
    let pageIndex = body.pageIndex != null ? Number(body.pageIndex) : null;
    let bookPage = null;
    if (bookPageId) {
      bookPage = await base44.asServiceRole.entities.BookPage.get(bookPageId).catch(() => null);
      if (bookPage && !bookId) bookId = bookPage.bookId;
      if (bookPage && pageIndex == null) pageIndex = bookPage.pageNumber || null;
    } else if (bookId && pageIndex != null) {
      // Resolve the BookPage by book + page number so the text is trusted.
      const found = await base44.asServiceRole.entities.BookPage.filter(
        { bookId, pageNumber: pageIndex },
        null,
        1
      ).catch(() => null);
      bookPage = found && found[0] ? found[0] : null;
    }
    if (!bookId) {
      return Response.json({ error: 'bookId or bookPageId required' }, { status: 400 });
    }
    const access = await checkBookAccess(base44, user, bookId, {
      guestPassToken,
    });
    if (!access.hasAccess) {
      return Response.json({ hasAccess: false, reason: access.reason || 'no_entitlement' }, { status: 403 });
    }
    // Signed out, only a free trial book may be heard. A locked book's
    // narration stays private. A free book with no saved audio may still be
    // generated, so Read for Me is not silent for a visitor with no account.
    if (cacheOnly && access.book?.isFree !== true) {
      return Response.json({ hasAccess: false, reason: 'no_entitlement' }, { status: 403 });
    }
    if (cacheOnly && access.book?.isFree === true) {
      cacheOnly = false;
    }

    const voiceName = ALLOWED_VOICES.has(body.voiceName) ? body.voiceName : DEFAULT_VOICE;
    const language = body.language ? String(body.language) : undefined;

    // Derive the narration text server-side from a trusted source: the page's
    // own text whenever it is written in the language being narrated — English
    // pages, and a book that is itself in that language (the Telugu edition's
    // pages are Telugu). A translation of an English book comes from
    // BookTranslation instead.
    const bookLanguage = String((access.book && access.book.language) || 'en').toLowerCase().slice(0, 2) || 'en';
    const spokenLanguage = String(language || bookLanguage).toLowerCase().slice(0, 2);
    let text = bookPage && spokenLanguage === bookLanguage ? stripHtml(bookPage.pageText) : '';
    // Fallback: only accept the client-supplied text if it is a verbatim
    // excerpt of the trusted source (Book.storyText for English, or the
    // BookTranslation record for other languages), so cache writes can never
    // carry unrelated content.
    if (!text) {
      const book = access.book || (await base44.asServiceRole.entities.Book.get(bookId).catch(() => null));
      let story = '';
      if (language && language !== 'en') {
        try {
          const trs = await base44.asServiceRole.entities.BookTranslation.filter({ bookId, language }, null, 1);
          story = (trs && trs[0] ? trs[0].text : '') || '';
        } catch { /* no translation — non-fatal */ }
      } else {
        story = book?.storyText || '';
      }
      const plain = normalizeWs(stripHtml(story));
      const clientText = normalizeWs((body.text || '').toString().slice(0, MAX_TEXT_CHARS));
      if (plain && clientText && plain.includes(clientText)) {
        text = clientText;
      }
    }
    if (!text || !text.trim()) {
      return Response.json({ error: 'no narration text for this page' }, { status: 404 });
    }
    text = text.slice(0, MAX_TEXT_CHARS);

    // (b) Cache key over text + voice + language (L1 in-memory).
    const cacheKey = await sha256Hex(`${text}|${voiceName}|${language || ''}`);

    let wasCached = false;
    let audioUrl, durationMs, provider, timings;

    // L1: isolate-scoped in-memory cache (fast, warm invocations only).
    const memCached = cache.get(cacheKey);
    if (memCached) {
      wasCached = true;
      audioUrl = memCached.audioUrl;
      durationMs = memCached.durationMs;
      provider = memCached.provider;
      timings = memCached.timings || estimateTimings(text, durationMs);
    } else {
      // L2: ReadAlongTiming cache keyed by book+page+voice (audio + timings).
      let timingRecord = null;
      if (pageIndex != null) {
        try {
          const found = await base44.asServiceRole.entities.ReadAlongTiming.filter(
            { book_id: bookId, page_index: pageIndex, voice: voiceName, language: language || 'en' },
            null,
            1
          );
          timingRecord = found && found[0] ? found[0] : null;
        } catch { /* entity read failure → generate fresh */ }
      }

      if (timingRecord && timingRecord.audio_url) {
        wasCached = true;
        audioUrl = timingRecord.audio_url;
        durationMs = timingRecord.audio_duration_ms || Math.round((text.length / 15) * 1000);
        provider = 'generate_speech';
        const cachedWords = parseWordTimings(timingRecord.timing_data);
        // Re-estimate sentence timings from the text (proportional to duration)
        // since only word timings are stored durably.
        const sentenceTimings = estimateTimings(text, durationMs).sentenceTimings;
        timings = {
          sentenceTimings,
          wordTimings: cachedWords && cachedWords.length ? cachedWords : estimateTimings(text, durationMs).wordTimings,
        };
      } else {
        // L3: NarrationCache (audio only, keyed by text+voice — shared across
        // all users/books so the same text+voice is generated once forever).
        let dbCached = null;
        try {
          const found = await base44.asServiceRole.entities.NarrationCache.filter({ cacheKey }, null, 1);
          dbCached = found && found[0] ? found[0] : null;
        } catch { /* entity read failure → generate fresh */ }

        if (dbCached) {
          audioUrl = dbCached.audioUrl;
          durationMs = dbCached.durationMs || Math.round((text.length / 15) * 1000);
          provider = dbCached.provider || 'generate_speech';
        } else if (cacheOnly) {
          return Response.json({ error: 'narration_unavailable' }, { status: 404 });
        } else {
          // Cache miss: generate fresh audio from whichever service can voice
          // this language (Telugu comes from the AI gateway, every other
          // language from the app's own speech service).
          const spoken = await synthesize(base44, {
            text,
            voiceName,
            language: spokenLanguage,
            bookId,
            pageNumber: pageIndex,
          });
          audioUrl = spoken.url;
          durationMs = spoken.durationMs;
          provider = spoken.provider;

          // Persist audio to NarrationCache so future readers reuse it.
          try {
            await base44.asServiceRole.entities.NarrationCache.create({
              cacheKey,
              audioUrl,
              durationMs,
              provider,
              voiceName,
              chars: text.length,
            });
          } catch { /* duplicate-key race or write failure — non-fatal */ }
        }

        timings = estimateTimings(text, durationMs);

        // A language the app's own speech service cannot voice is kept on the
        // page itself: this recording is what every later play uses, so a reader
        // on a device with no voice for the language still hears the page, and
        // nothing is generated twice. (English and Spanish keep their per-play
        // voice, so a reader's chosen voice still works there.)
        // Only the book's default voice is kept on the page itself: a reader's
        // own choice of voice must never replace the recording everyone shares.
        if (
          provider === 'ai_gateway_tts' &&
          voiceName === DEFAULT_VOICE &&
          bookPage &&
          spokenLanguage === bookLanguage
        ) {
          try {
            await base44.asServiceRole.entities.BookPage.update(bookPage.id, {
              narrationUrl: audioUrl,
              durationMs,
              sentenceTimings: JSON.stringify(timings.sentenceTimings),
              wordTimings: JSON.stringify(timings.wordTimings),
              timingSource: 'estimated_proportional',
            });
          } catch { /* the audio still plays from this response */ }
        }

        // Persist audio + timings to ReadAlongTiming (keyed by book+page+voice)
        // so subsequent plays of this page read from cache without regen.
        if (pageIndex != null) {
          try {
            await base44.asServiceRole.entities.ReadAlongTiming.create({
              book_id: bookId,
              page_index: pageIndex,
              voice: voiceName,
              language: language || 'en',
              audio_url: audioUrl,
              audio_duration_ms: durationMs,
              timing_data: JSON.stringify(toMsTimings(timings.wordTimings)),
              source: 'estimated_proportional',
            });
          } catch { /* duplicate or write failure — non-fatal */ }
        }
      }

      // Promote to L1.
      if (cache.size >= CACHE_MAX) {
        const firstKey = cache.keys().next().value;
        if (firstKey) cache.delete(firstKey);
      }
      cache.set(cacheKey, { audioUrl, durationMs, provider, chars: text.length, timings });
    }

    return Response.json({
      audioUrl,
      durationMs,
      provider,
      cacheKey,
      voice: voiceName,
      cached: wasCached,
      pageIndex,
      sentenceTimings: timings.sentenceTimings,
      wordTimings: timings.wordTimings,
    });
  } catch (error) {
    return internalError(error, "generateReadAlongNarration");
  }
}