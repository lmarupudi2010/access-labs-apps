import { createClientFromRequest } from 'npm:@base44/sdk@0.8.44';
import { internalError } from "../../shared/internalError.ts";

// Admin-only: download a single file from the owner's Google Drive and stream
// its bytes back to the admin client (which then stores it privately and runs
// the existing client-side extraction pipeline). Returns the raw PDF bytes —
// the client calls this via base44.functions.fetch so it can read a Blob.

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(() => null);
    if (!user || user.role !== 'admin') {
      return Response.json({ error: 'admin only' }, { status: 403 });
    }
    const body = await req.json().catch(() => ({}));
    const fileId = (body.fileId || '').toString();
    if (!fileId) return Response.json({ error: 'fileId required' }, { status: 400 });

    const { accessToken } = await base44.asServiceRole.connectors.getConnection('googledrive');
    const r = await fetch(
      `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?alt=media`,
      { headers: { Authorization: `Bearer ${accessToken}` } }
    );
    if (!r.ok) {
      const t = await r.text().catch(() => '');
      return Response.json(
        { error: `Drive download failed (${r.status})`, detail: t.slice(0, 200) },
        { status: 502 }
      );
    }
    const buf = await r.arrayBuffer();
    return new Response(buf, {
      status: 200,
      headers: { 'Content-Type': 'application/pdf', 'Cache-Control': 'no-store' },
    });
  } catch (error) {
    return internalError(error, "driveFetchFile");
  }
}