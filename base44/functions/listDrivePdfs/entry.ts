import { createClientFromRequest } from 'npm:@base44/sdk@0.8.44';
import { internalError } from "../../shared/internalError.ts";

// Admin-only: list PDF files in the builder's connected Google Drive (shared
// connector, drive.readonly). Used by the "Add a storybook" Drive picker so an
// admin can choose a source PDF to narrate. Paginated via pageToken.

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(() => null);
    if (!user || user.role !== 'admin') {
      return Response.json({ error: 'admin only' }, { status: 403 });
    }
    const body = await req.json().catch(() => ({})) || {};
    const pageToken = (body.pageToken || '').toString();

    const { accessToken } = await base44.asServiceRole.connectors.getConnection('googledrive');
    let url =
      'https://www.googleapis.com/drive/v3/files?q=' +
      encodeURIComponent("mimeType='application/pdf' and trashed=false") +
      '&fields=files(id,name,size,modifiedTime),nextPageToken&pageSize=50&orderBy=modifiedTime desc';
    if (pageToken) url += '&pageToken=' + encodeURIComponent(pageToken);

    const r = await fetch(url, { headers: { Authorization: `Bearer ${accessToken}` } });
    if (!r.ok) {
      const t = await r.text().catch(() => '');
      return Response.json(
        { error: `Drive list failed (${r.status})`, detail: t.slice(0, 200) },
        { status: 502 }
      );
    }
    const data = await r.json();
    return Response.json({
      files: data.files || [],
      nextPageToken: data.nextPageToken || null,
    });
  } catch (error) {
    return internalError(error, "listDrivePdfs");
  }
}