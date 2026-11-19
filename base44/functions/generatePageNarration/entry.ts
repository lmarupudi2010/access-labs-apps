import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import OpenAI from 'npm:openai';
import { uploadPublicAsset } from '../../shared/r2Storage.ts';

// Records the narration audio for a run of a book's pages, once, on the book
// itself: BookPage.narrationUrl then plays instantly for every reader on every
// device — no account, no device voice, and no cost per play.
//
// Built for the long-form titles the app's own speech service cannot voice
// (it has no Telugu), where a phone carrying only English voices would
// otherwise stay silent. Admin-only and bounded: it takes a page range, writes
// the audio for the pages in it, and reports how many are left.

const VOICES = {
  en: { voice: 'nova', language: 'en', style: 'Read warmly and unhurried, the way a parent reads a chapter aloud to a child.' },
  te: { voice: 'nova', language: 'te', style: 'Read warmly and unhurried in clear Telugu, the way a parent reads a chapter aloud to a child.' },
  hi: { voice: 'nova', language: 'hi', style: 'Read warmly and unhurried in clear Hindi, the way a parent reads a chapter aloud to a child.' },
  ta: { voice: 'nova', language: 'ta', style: 'Read warmly and unhurried in clear Tamil, the way a parent reads a chapter aloud to a child.' },
  es: { voice: 'nova', language: 'es', style: 'Read warmly and unhurried in clear Spanish, the way a parent reads a chapter aloud to a child.' },
};

const CONCURRENCY = 6;

function plainText(value) {
  return String(value || '')
    .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

// 128 kbit/s mp3: 16 bytes per millisecond, used only when the response carries
// no duration of its own.
const durationFromBytes = (bytes) => Math.round((bytes || 0) / 16);

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user || user.role !== 'admin') {
      return Response.json({ error: 'Forbidden' }, { status: 403 });
    }

    const body = await req.json().catch(() => ({}));
    const bookId = String(body.bookId || '');
    if (!bookId) return Response.json({ error: 'bookId is required' }, { status: 400 });
    const fromPage = Math.max(1, Number(body.fromPage) || 1);
    const toPage = Math.max(fromPage, Number(body.toPage) || fromPage);
    const language = String(body.language || 'en').toLowerCase().slice(0, 2);
    const chosen = VOICES[language] || VOICES.en;
    const force = body.force === true;

    const pages = await base44.asServiceRole.entities.BookPage.filter({ bookId }, 'pageNumber', 1000);
    const inRange = (pages || []).filter(
      (p) => (p.pageNumber || 0) >= fromPage && (p.pageNumber || 0) <= toPage
    );
    const targets = inRange
      .filter((p) => force || !p.narrationUrl)
      .filter((p) => plainText(p.pageText).length > 0);

    const { baseURL, token, headers } = base44.asServiceRole.aiGateway.connection();
    const client = new OpenAI({ baseURL, apiKey: token, defaultHeaders: headers, maxRetries: 0 });

    const done = [];
    const failed = [];

    for (let i = 0; i < targets.length; i += CONCURRENCY) {
      const batch = targets.slice(i, i + CONCURRENCY);
      const settled = await Promise.allSettled(
        batch.map(async (page) => {
          const text = plainText(page.pageText).slice(0, 4000);
          const speech = await client.audio.speech.create({
            model: 'gpt_4o_mini_tts',
            input: text,
            voice: chosen.voice,
            language: chosen.language,
            instructions: chosen.style,
            response_format: 'mp3',
          });
          const bytes = new Uint8Array(await speech.arrayBuffer());
          if (!bytes.length) throw new Error('no audio returned');
          const url = await uploadPublicAsset(
            `narration/${bookId}/p${String(page.pageNumber).padStart(4, '0')}-${language}.mp3`,
            bytes,
            'audio/mpeg'
          );
          await base44.asServiceRole.entities.BookPage.update(page.id, {
            narrationUrl: url,
            durationMs: durationFromBytes(bytes.length),
          });
          return { page: page.pageNumber, bytes: bytes.length };
        })
      );
      settled.forEach((entry, index) => {
        if (entry.status === 'fulfilled') done.push(entry.value);
        else {
          failed.push({
            page: batch[index].pageNumber,
            error: String((entry.reason && entry.reason.message) || entry.reason).slice(0, 160),
          });
        }
      });
    }

    if (failed.length) console.error('generatePageNarration: failed pages', failed.slice(0, 5));

    const after = await base44.asServiceRole.entities.BookPage.filter({ bookId }, 'pageNumber', 1000);
    const remaining = (after || []).filter(
      (p) =>
        (p.pageNumber || 0) >= fromPage &&
        (p.pageNumber || 0) <= toPage &&
        !p.narrationUrl &&
        plainText(p.pageText).length > 0
    ).length;

    return Response.json({
      bookId,
      language,
      voice: chosen.voice,
      done: done.length,
      failed: failed.length,
      pages: done.map((d) => d.page),
      bytes: done.reduce((sum, d) => sum + d.bytes, 0),
      failures: failed.slice(0, 5),
      remaining,
    });
  } catch (error) {
    console.error('generatePageNarration failed', error);
    return Response.json({ error: String((error && error.message) || error) }, { status: 500 });
  }
}