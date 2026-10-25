import { createClientFromRequest } from 'npm:@base44/sdk@0.8.44';
import { internalError } from "../../shared/internalError.ts";
import { checkCallerRateLimit } from '../../shared/callerRateLimit.ts';

// Generate (or return cached) narration for one storybook page, using the
// built-in warm voices (river/honey/sunny/storm/spark). Access is verified via
// a user-scoped Storybook read (RLS), so only the owner (or any authenticated
// user for a catalog book) can generate audio. Audio is cached durably:
//   - StorybookPage.narrationUrl + durationMs are persisted after first gen.
//   - NarrationCache entity dedupes across books/pages by text+voice hash.
// GenerateSpeech returns a public media.base44.com URL (unguessable filename).

const ALLOWED_VOICES = new Set(['river', 'honey', 'sunny', 'storm', 'spark']);
const DEFAULT_VOICE = 'honey';
const MAX_TEXT_CHARS = 3000;

async function sha256Hex(str) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(str));
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    // Absolute per-identity quota, keyed on the authenticated user id. Speech
    // generation is billed per character, so an unbounded caller could drain
    // TTS credits; the ceiling still covers first-read narration of a long book.
    if (!(await checkCallerRateLimit(base44, user.id, { prefix: 'storybook-tts', windowMs: 15 * 60 * 1000, max: 120 }))) {
      return Response.json({ error: 'rate_limited' }, { status: 429 });
    }

    const body = await req.json().catch(() => ({})) || {};
    const storybookId = (body.storybookId || '').toString();
    const pageNumber = Number(body.pageNumber);
    if (!storybookId || !pageNumber) {
      return Response.json({ error: 'storybookId and pageNumber required' }, { status: 400 });
    }

    // Access check via user-scoped read (RLS enforces owner/catalog/admin).
    let book;
    try {
      book = await base44.entities.Storybook.get(storybookId);
    } catch {
      return Response.json({ error: 'not found' }, { status: 403 });
    }
    const voiceName = ALLOWED_VOICES.has(book.voiceName) ? book.voiceName : DEFAULT_VOICE;

    const pages = await base44.asServiceRole.entities.StorybookPage.filter(
      { storybookId, pageNumber },
      null,
      5
    );
    const page = (pages || [])[0];
    if (!page) return Response.json({ error: 'page not found' }, { status: 404 });

    // Already narrated — return the persisted URL.
    if (page.narrationUrl) {
      return Response.json({
        audioUrl: page.narrationUrl,
        durationMs: page.durationMs || 0,
        cached: true,
      });
    }

    const text = (page.pageText || '').slice(0, MAX_TEXT_CHARS);
    if (!text.trim()) {
      return Response.json({ audioUrl: null, durationMs: 0, cached: false });
    }

    const cacheKey = await sha256Hex(`${text}|${voiceName}`);

    // Durable cache hit (NarrationCache) — reuse the audio URL without regenerating.
    const cached = await base44.asServiceRole.entities.NarrationCache.filter(
      { cacheKey },
      null,
      1
    );
    let audioUrl;
    let durationMs;
    if (cached && cached[0]) {
      audioUrl = cached[0].audioUrl;
      durationMs = cached[0].durationMs || 0;
    } else {
      const tts = await base44.asServiceRole.integrations.Core.GenerateSpeech({
        text,
        voice: voiceName,
      });
      audioUrl = tts.url;
      durationMs = Math.round((text.length / 15) * 1000);
      try {
        await base44.asServiceRole.entities.NarrationCache.create({
          cacheKey,
          audioUrl,
          durationMs,
          provider: 'generate_speech',
          voiceName,
          chars: text.length,
        });
      } catch {}
    }

    // Persist to the page so the next read is instant.
    await base44.asServiceRole.entities.StorybookPage.update(page.id, {
      narrationUrl: audioUrl,
      durationMs,
    });

    return Response.json({
      audioUrl,
      durationMs,
      cached: !!(cached && cached[0]),
    });
  } catch (error) {
    return internalError(error, "generateStorybookNarration");
  }
}