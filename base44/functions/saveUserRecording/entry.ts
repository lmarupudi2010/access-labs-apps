import { createClientFromRequest } from 'npm:@base44/sdk@0.8.44';
import { internalError } from "../../shared/internalError.ts";
import { checkBookAccess } from '../../shared/entitlements.ts';
import { isValidRecordingFileUri } from '../../shared/recordingFileUri.ts';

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

    // Validate + clean tracks. Each fileUri must be an opaque app-private-storage
    // reference issued by UploadPrivateFile — never an external URL or an R2
    // intake ref — so a caller cannot persist a reference to a file outside its
    // own upload namespace and later have it signed.
    const cleanTracks = tracks
      .map((t) => ({
        pageNumber: Number(t.pageNumber) || 0,
        fileUri: (t.fileUri || '').toString(),
        durationMs: Number(t.durationMs) || 0,
      }))
      .filter((t) => isValidRecordingFileUri(t.fileUri));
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

    // Optional: the child profile that was reading. Accepted only when it is
    // one of the caller's own profiles, so a recording can never be attached to
    // somebody else's child.
    let profileId = '';
    const rawProfileId = (body.profileId || '').toString();
    if (rawProfileId) {
      const profile = await base44.asServiceRole.entities.ReaderProfile.get(rawProfileId).catch(() => null);
      if (profile && profile.parentUserId === user.id) profileId = rawProfileId;
    }

    const durationMs = cleanTracks.reduce((a, t) => a + (t.durationMs || 0), 0);
    const created = await base44.entities.UserBookRecording.create({
      book_id: bookId,
      user_id: user.id,
      profileId,
      title,
      voice_label: voiceLabel,
      tracksJson: JSON.stringify(cleanTracks),
      durationMs,
      pageCount: cleanTracks.length,
    });
    return Response.json({ recording: created });
  } catch (error) {
    return internalError(error, "saveUserRecording");
  }
}