import { createClientFromRequest } from 'npm:@base44/sdk@0.8.44';
import { internalError } from "../../shared/internalError.ts";
import { checkBookAccess } from '../../shared/entitlements.ts';
import { isValidRecordingFileUri } from '../../shared/recordingFileUri.ts';

// Returns short-lived signed playback URLs for one of the caller's own private
// narration recordings. RLS already restricts UserBookRecording reads to the
// owner, but we re-check ownership + the book entitlement gate (same
// verifyBookAccess gate the reader uses) before minting signed URLs, so a
// parent's recording only ever plays through the owner's entitled session.

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    const body = await req.json().catch(() => ({}));
    const recordingId = (body.recordingId || '').toString();
    if (!recordingId) return Response.json({ error: 'recordingId required' }, { status: 400 });

    let rec;
    try {
      rec = await base44.entities.UserBookRecording.get(recordingId);
    } catch {
      return Response.json({ error: 'not_found' }, { status: 404 });
    }
    if (!rec) return Response.json({ error: 'not_found' }, { status: 404 });
    if (rec.user_id !== user.id) return Response.json({ error: 'forbidden' }, { status: 403 });

    // Same entitlement gate as the reader.
    const access = await checkBookAccess(base44, user, rec.book_id);
    if (!access.hasAccess) {
      return Response.json({ error: 'not_entitled', reason: access.reason }, { status: 403 });
    }

    let tracks = [];
    try { tracks = JSON.parse(rec.tracksJson || '[]'); } catch { tracks = []; }
    const out = [];
    for (const t of tracks) {
      let signedUrl = null;
      // Defense in depth: only sign fileUri values that pass the same
      // app-private-storage validation enforced at save time, so a record
      // written before this gate (or by a bypassed path) cannot mint a URL
      // for a file outside the end-user upload namespace.
      if (isValidRecordingFileUri(t.fileUri)) {
        try {
          const s = await base44.asServiceRole.integrations.Core.CreateFileSignedUrl({
            file_uri: t.fileUri,
            expires_in: 3600,
          });
          signedUrl = s?.signed_url || null;
        } catch { signedUrl = null; }
      }
      out.push({ pageNumber: t.pageNumber, signedUrl, durationMs: t.durationMs });
    }
    return Response.json({
      recording: {
        id: rec.id,
        title: rec.title,
        voice_label: rec.voice_label,
        book_id: rec.book_id,
      },
      tracks: out,
    });
  } catch (error) {
    return internalError(error, "getRecordingPlayback");
  }
}