import { createClientFromRequest } from 'npm:@base44/sdk@0.8.44';

function fail(msg, status = 400) {
  return Response.json({ error: msg }, { status });
}

// Mints a short-lived signed URL for a stage's privately-stored production file
// (Cover/Interior PDF, ReadAlong master). Admin-only — the file_uri never leaves
// the server; only a time-boxed download URL is returned to the admin client.
export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(() => null);
    if (!user || user.role !== 'admin') return fail('admin only', 403);
    const body = await req.json().catch(() => ({}));
    const { bookId, stage } = body || {};
    if (!bookId || !stage) return fail('bookId and stage required');

    const stages = await base44.asServiceRole.entities.ProductionStage.filter({ bookId, stage }, null, 10);
    const stg = stages && stages[0];
    if (!stg || !stg.file_url) return fail('no file uploaded for this stage', 404);

    const out = await base44.asServiceRole.integrations.Core.CreateFileSignedUrl({
      file_uri: stg.file_url,
      expires_in: 300,
    });
    return Response.json({
      signed_url: out.signed_url,
      file_name: stg.file_name,
      file_version: stg.file_version,
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}