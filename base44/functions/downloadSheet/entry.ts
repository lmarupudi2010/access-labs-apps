import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { internalError } from '../../shared/internalError.ts';
import { ensureDownloadsSheet } from '../../shared/downloadSheet.ts';

// Admin-only: the Google Sheet every printable download is logged into. It is
// created on the first download; opening this from Admin → Downloads creates it
// straight away when nothing has been downloaded yet, so the owner always has a
// link to open.
export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.role !== 'admin') return Response.json({ error: 'Admins only' }, { status: 403 });

    let sheet;
    try {
      sheet = await ensureDownloadsSheet(base44);
    } catch (e) {
      if (String(e?.message || '').includes('not connected') || e?.status === 404) {
        return Response.json({ needsConnection: true, error: 'Google Sheets is not connected yet.' }, { status: 409 });
      }
      throw e;
    }

    return Response.json({
      ok: true,
      spreadsheetUrl: sheet.spreadsheetUrl,
      rowCount: sheet.rowCount,
      lastLoggedAt: sheet.lastLoggedAt,
    });
  } catch (error) {
    return internalError(error, 'downloadSheet');
  }
}