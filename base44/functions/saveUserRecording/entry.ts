import { createClientFromRequest } from 'npm:@base44/sdk@0.8.44';
import { checkBookAccess } from '../../shared/entitlements.ts';

// Premium perk: an entitled user saves their own per-page mic narration for a
// book. Enforces the same verifyBookAccess entitlement gate used by the reader,
// and a per-book recording cap to control private storage. Audio files are
// uploaded client-side to private storage (UploadPrivateFile) before this call;
// this function only validates and persists the record (user-scoped create, so
// created_by_id is stamped automatically as the owner).

const MAX_RECORDINGS_PER_BOOK = 5;

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    const body = await req.json().catch(() => ({}));
    const bookId = (body.bookId || '').toString();
    const title = (body.title || '').toString().trim();
    const voiceLabel = (body.voiceLabel || '').toString().trim();
    const tracks = Array.isArray(body.tracks) ? body.tracks : [];
    if (!bookId) return Response.json({ error: 'bookId required' }, { status: 400 });
    if (!title) return Response.json({ error: 'title required' }, { status: 400 });
    if (!voiceLabel) return Response.json({ error: 'voiceLabel required' }, { status: 400 });

    // Entitlement gate — only owners/entitled users can record for a book.
    const access = await checkBookAccess(base44, user, bookId);
    if (!access.hasAccess) {
      return Response.json({ error: 'not_entitled', reason: access.reason }, { status: 403 });
    }

    // Validate + clean tracks (each must reference a private file URI).
    const cleanTracks = tracks
      .map((t) => ({
        pageNumber: Number(t.pageNumber) || 0,
        fileUri: (t.fileUri || '').toString(),
        durationMs: Number(t.durationMs) || 0,
      }))
      .filter((t) => t.fileUri);
    if (cleanTracks.length === 0) {
      return Response.json({ error: 'no_tracks' }, { status: 400 });
    }

    // Per-book count limit (owner's recordings only).
    const existing = await base44.entities.UserBookRecording.filter({
      book_id: bookId,
      user_id: user.id,
    });
    if ((existing || []).length >= MAX_RECORDINGS_PER_BOOK) {
      return Response.json({ error: 'limit_reached', limit: MAX_RECORDINGS_PER_BOOK }, { status: 409 });
    }

    const durationMs = cleanTracks.reduce((a, t) => a + (t.durationMs || 0), 0);
    const created = await base44.entities.UserBookRecording.create({
      book_id: bookId,
      user_id: user.id,
      title,
      voice_label: voiceLabel,
      tracksJson: JSON.stringify(cleanTracks),
      durationMs,
      pageCount: cleanTracks.length,
    });
    return Response.json({ recording: created });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}