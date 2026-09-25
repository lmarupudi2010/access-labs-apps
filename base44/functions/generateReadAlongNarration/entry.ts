import { createClientFromRequest } from 'npm:@base44/sdk@0.8.44';
import { checkBookAccess } from '../../shared/entitlements.ts';

// Full audio contract for the Read-Along Companion's narration.
// Entitlement-gated, voice-honoring, clamped, capped, cached.
// Now also estimates sentence/word timings and persists them to BookPage
// so karaoke highlighting works on subsequent loads without re-generation.

const ALLOWED_VOICES = new Set(['river', 'honey', 'sunny', 'storm', 'spark']);
const DEFAULT_VOICE = 'honey';
const MAX_TEXT_CHARS = 3000;

// Isolate-scoped cache (survives warm invocations, lost on cold start).
const cache = new Map();
const CACHE_MAX = 200;

async function sha256Hex(str) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(str));
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

// Split text into sentences (mirrors the client-side splitSentences).
function splitSentences(text) {
  if (!text) return [];
  const parts = text.match(/[^.!?…]+[.!?…]+(?:["'”’)\s]+|$)|[^.!?…]+$/g) || [];
  return parts.map((s) => s.trim()).filter(Boolean);
}

// Estimate sentence + word timings from text length, distributed by
// character count. GenerateSpeech does not return real timestamps.
function estimateTimings(text, durationMs) {
  const sentences = splitSentences(text);
  if (sentences.length === 0) return { sentenceTimings: [], wordTimings: [] };
  const durationSec = Math.max(0.1, durationMs / 1000);
  const totalChars = sentences.reduce((a, s) => a + Math.max(1, s.length), 0) || 1;
  const sentenceTimings = [];
  const wordTimings = [];
  let acc = 0;
  for (const sentence of sentences) {
    const start = (acc / totalChars) * durationSec;
    acc += Math.max(1, sentence.length);
    const end = (acc / totalChars) * durationSec;
    sentenceTimings.push({ text: sentence, start, end });
    const words = sentence.split(/\s+/).filter(Boolean);
    const sentChars = words.reduce((a, w) => a + Math.max(1, w.length), 0) || 1;
    let wAcc = 0;
    for (const word of words) {
      const wStart = start + (wAcc / sentChars) * (end - start);
      wAcc += Math.max(1, word.length);
      const wEnd = start + (wAcc / sentChars) * (end - start);
      wordTimings.push({ word, start: wStart, end: wEnd });
    }
  }
  return { sentenceTimings, wordTimings };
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

    // (a) Entitlement gate — always enforced. Resolve bookId from the
    // BookPage record when only bookPageId is provided, so the gate cannot
    // be bypassed by omitting bookId.
    let bookId = body.bookId || null;
    const bookPageId = body.bookPageId || null;
    let bookPage = null;
    if (bookPageId) {
      bookPage = await base44.asServiceRole.entities.BookPage.get(bookPageId).catch(() => null);
      if (bookPage && !bookId) bookId = bookPage.bookId;
    }
    if (!bookId) {
      return Response.json({ error: 'bookId or bookPageId required' }, { status: 400 });
    }
    const access = await checkBookAccess(base44, user, bookId);
    if (!access.hasAccess) {
      return Response.json({ hasAccess: false, reason: access.reason || 'no_entitlement' }, { status: 403 });
    }

    const voiceName = ALLOWED_VOICES.has(body.voiceName) ? body.voiceName : DEFAULT_VOICE;
    const language = body.language ? String(body.language) : undefined;

    // (b) Cache key over text + voice + language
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
      // L2: durable NarrationCache entity (survives cold starts, shared across
      // all users — same text+voice = same audio, generated once forever).
      let dbCached = null;
      try {
        const found = await base44.asServiceRole.entities.NarrationCache.filter({ cacheKey }, null, 1);
        dbCached = found && found[0] ? found[0] : null;
      } catch { /* entity read failure → generate fresh */ }

      if (dbCached) {
        wasCached = true;
        audioUrl = dbCached.audioUrl;
        durationMs = dbCached.durationMs || Math.round((text.length / 15) * 1000);
        provider = dbCached.provider || 'generate_speech';
        timings = estimateTimings(text, durationMs);
      } else {
        // Cache miss: generate fresh audio via TTS.
        const tts = await base44.asServiceRole.integrations.Core.GenerateSpeech({
          text,
          voice: voiceName,
          language_code: language,
        });
        audioUrl = tts.url;
        durationMs = Math.round((text.length / 15) * 1000);
        provider = 'generate_speech';
        timings = estimateTimings(text, durationMs);

        // Persist to L2 so future readers (and cold starts) reuse this audio.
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

      // Promote to L1.
      if (cache.size >= CACHE_MAX) {
        const firstKey = cache.keys().next().value;
        if (firstKey) cache.delete(firstKey);
      }
      cache.set(cacheKey, { audioUrl, durationMs, provider, chars: text.length, timings });
    }

    // (c) Persist estimated timings to BookPage so they accumulate per page.
    // Only write if the BookPage doesn't already have real timings (from intake).
    // Access was already verified by the entitlement gate above.
    if (bookPageId && bookPage && !bookPage.sentenceTimings) {
      try {
        await base44.asServiceRole.entities.BookPage.update(bookPageId, {
          sentenceTimings: JSON.stringify(timings.sentenceTimings),
          wordTimings: JSON.stringify(timings.wordTimings),
          durationMs,
        });
      } catch {
        // best-effort — don't fail the narration if BookPage update fails
      }
    }

    return Response.json({
      audioUrl,
      durationMs,
      provider,
      cacheKey,
      voice: voiceName,
      cached: wasCached,
      sentenceTimings: timings.sentenceTimings,
      wordTimings: timings.wordTimings,
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}