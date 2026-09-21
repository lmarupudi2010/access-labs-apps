import { createClientFromRequest } from 'npm:@base44/sdk@0.8.44';
import { pickActive } from '../../shared/productionStages.ts';

function fail(msg, status = 400) {
  return Response.json({ error: msg }, { status });
}

// Mints a short-lived signed URL for a stage's privately-stored production file.
// fileKind "primary" (default) returns the Cover/Interior/master-audio file;
// fileKind "timing" returns the ReadAlong timing file. Admin-only.
export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(() => null);
    if (!user || user.role !== 'admin') return fail('admin only', 403);
    const body = await req.json().catch(() => ({}));
    const { bookId, stage, fileKind } = body || {};
    if (!bookId || !stage) return fail('bookId and stage required');
    const kind = fileKind || 'primary';

    const stages = await base44.asServiceRole.entities.ProductionStage.filter({ bookId, stage }, null, 10);
    const stg = pickActive(stages);
    const fileUri = kind === 'timing' ? stg && stg.secondary_file_url : stg && stg.file_url;
    if (!fileUri) return fail('no file uploaded for this stage', 404);

    const out = await base44.asServiceRole.integrations.Core.CreateFileSignedUrl({
      file_uri: fileUri,
      expires_in: 300,
    });
    return Response.json({
      signed_url: out.signed_url,
      file_name: kind === 'timing' ? stg.secondary_file_name : stg.file_name,
      file_version: kind === 'timing' ? stg.secondary_file_version : stg.file_version,
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}