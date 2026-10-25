import { createClientFromRequest } from 'npm:@base44/sdk@0.8.52';
import { internalError } from "../../shared/internalError.ts";
import { secrets } from 'base44:runtime';

// Public asset host(s) the app serves its own files from. Client-side asset
// validation uses this alongside the built-in storage hosts so R2-served
// illustrations and narration render in admin previews too. Signed-in users
// only; returns hosts, never keys or credentials.
export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(() => null);
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const hosts = [];
    try {
      const raw = String(secrets.get('R2_PUBLIC_DOMAIN') || '').trim();
      if (raw) {
        const url = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
        if (url.host) hosts.push(url.host.toLowerCase());
      }
    } catch {
      /* no R2 CDN configured — callers keep the built-in hosts */
    }

    return Response.json({ hosts });
  } catch (error) {
    return internalError(error, "getStorageHosts");
  }
}