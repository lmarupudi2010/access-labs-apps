import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { csvFor } from '../../shared/tpt.ts';
import { internalError } from '../../shared/internalError.ts';

// Admin-only Teachers Pay Teachers export. Returns one CSV row per
// SafetyPrintable record and is never reachable by a signed-out visitor or a
// non-admin user. Nothing is written and nothing is published.
export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth
      .me()
      .catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.role !== 'admin') return Response.json({ error: 'Admins only' }, { status: 403 });

    const rows = await base44.asServiceRole.entities.SafetyPrintable.list('-created_date', 500);
    const csv = csvFor(rows || []);

    console.log('tptExportCsv', { count: (rows || []).length });
    return new Response(csv, {
      status: 200,
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': 'attachment; filename="safety-printables-tpt.csv"',
        'Cache-Control': 'no-store',
      },
    });
  } catch (error) {
    console.error('tptExportCsv failed', error);
    return internalError(error, 'tptExportCsv');
  }
}