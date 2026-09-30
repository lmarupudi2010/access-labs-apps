import { createClientFromRequest } from 'npm:@base44/sdk@0.8.52';
import { uploadPublicAsset, uploadPrivateAsset, getPresignedPdfUrl, signPrivateFileRef, assetKey, isR2PrivateRef } from '../../shared/r2Storage.ts';

// TEMPORARY verification endpoint for the R2 storage utility: uploads one
// public and one private object, reads both back through their public /
// presigned urls, and confirms the pre-migration private-file fallback still
// signs. Deleted right after the check.
const EXISTING_CORE_REF = 'mp/private/6aac5b702d3cebcc19353126/7f258ba05_Interior_Print_v01.pdf';

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(() => null);
    if (!user || user.role !== 'admin') {
      return Response.json({ error: 'admin only' }, { status: 403 });
    }

    const bytes = new TextEncoder().encode(`access labs r2 check ${Date.now()}`);
    const publicUrl = await uploadPublicAsset(assetKey('_checks', 'public-check.txt'), bytes, 'text/plain');
    const privateRef = await uploadPrivateAsset(assetKey('_checks', 'private-check.txt'), bytes, 'text/plain');
    const signedUrl = await getPresignedPdfUrl(privateRef, 300);

    const publicRes = await fetch(publicUrl);
    const signedRes = await fetch(signedUrl);

    // Pre-migration files (app private storage) must still sign + read.
    const legacySigned = await signPrivateFileRef(base44, EXISTING_CORE_REF, 300);
    const legacyRes = legacySigned ? await fetch(legacySigned) : null;

    return Response.json({
      publicUrl,
      publicStatus: publicRes.status,
      publicBody: (await publicRes.text()).slice(0, 40),
      privateRef,
      isPrivateRef: isR2PrivateRef(privateRef),
      signedStatus: signedRes.status,
      signedBody: (await signedRes.text()).slice(0, 40),
      legacySignedHost: legacySigned ? new URL(legacySigned).host : null,
      legacyStatus: legacyRes ? legacyRes.status : null,
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}