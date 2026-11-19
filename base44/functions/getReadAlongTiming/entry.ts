import { createClientFromRequest } from 'npm:@base44/sdk@0.8.49';
import { internalError } from "../../shared/internalError.ts";
import { checkBookAccess } from '../../shared/entitlements.ts';

// Lookup function: returns cached word-level timings for a book+page+voice.
// Entitlement-gated — only returns data when the caller has access to the book.
// Returns { found: false } when no timing record exists (so the caller can fall
// back to proportional pacing).

const ALLOWED_VOICES = new Set(['river', 'honey', 'sunny', 'storm', 'spark']);
const DEFAULT_VOICE = 'honey';

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(() => null);
    const body = await req.json().catch(() => ({}));

    const bookId = body.bookId || null;
    const pageIndex = body.pageIndex != null ? Number(body.pageIndex) : null;
    if (!bookId || pageIndex == null || !Number.isFinite(pageIndex)) {
      return Response.json({ error: 'bookId and pageIndex required' }, { status: 400 });
    }
    const voice = ALLOWED_VOICES.has(body.voice) ? body.voice : DEFAULT_VOICE;
    const language = body.language ? String(body.language) : 'en';

    const access = await checkBookAccess(base44, user, bookId, {
      guestPassToken: body.guestPassToken,
    });
    if (!access.hasAccess) {
      return Response.json({ hasAccess: false, reason: access.reason || 'no_entitlement' }, { status: 403 });
    }

    let record = null;
    try {
      const found = await base44.asServiceRole.entities.ReadAlongTiming.filter(
        { book_id: bookId, page_index: pageIndex, voice, language },
        null,
        1
      );
      record = found && found[0] ? found[0] : null;
    } catch {
      /* entity read failure → treat as not found */
    }

    if (!record) return Response.json({ found: false });

    let wordTimings = null;
    try {
      const arr = typeof record.timing_data === 'string' ? JSON.parse(record.timing_data) : record.timing_data;
      if (Array.isArray(arr)) {
        wordTimings = arr
          .map((x) => ({
            word: String(x.word || ''),
            start: (Number(x.startMs) || 0) / 1000,
            end: (Number(x.endMs) || 0) / 1000,
          }))
          .filter((x) => Number.isFinite(x.start) && Number.isFinite(x.end));
      }
    } catch {
      /* corrupt timing_data → null */
    }

    return Response.json({
      found: true,
      audioUrl: record.audio_url || null,
      audioDurationMs: record.audio_duration_ms || null,
      wordTimings,
      // Provenance of the stored timings ('estimated_proportional' for
      // server-generated estimates) so the reader never karaokes on them.
      source: record.source || null,
    });
  } catch (error) {
    return internalError(error, "getReadAlongTiming");
  }
}