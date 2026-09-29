// Access grants for the email-gated weekly free printable.
//
// The weekly printable is the one download that requires the newsletter
// signup. submitSubscriber writes a short-lived grant row keyed by a hash of
// the subscriber's email; the PDF endpoint refuses the weekly printable
// without a live grant, so the gate is enforced on the server rather than in
// the page. Grants are written with the service role and are not readable from
// the client (RateLimitCounter is admin-only).

import { sha256Hex } from "./publicFormGuard.ts";

const GRANT_TTL_MS = 60 * 60 * 1000; // download link stays valid for an hour

export async function emailHash(email: string): Promise<string> {
  return (await sha256Hex(`email:${String(email).trim().toLowerCase()}`)).slice(0, 40);
}

function grantKey(printableId: string, hash: string): string {
  return `pdfgrant:${printableId}:${hash}`;
}

export async function createGrant(base44: any, printableId: string, hash: string): Promise<void> {
  const row = {
    key: grantKey(printableId, hash),
    windowStart: Date.now() + GRANT_TTL_MS,
    count: 1,
  };
  const existing = await base44.asServiceRole.entities.RateLimitCounter.filter(
    { key: row.key },
    null,
    1
  );
  if (existing && existing[0]) await base44.asServiceRole.entities.RateLimitCounter.update(existing[0].id, row);
  else await base44.asServiceRole.entities.RateLimitCounter.create(row);
}

export async function hasGrant(base44: any, printableId: string, hash: string): Promise<boolean> {
  if (!hash) return false;
  const rows = await base44.asServiceRole.entities.RateLimitCounter.filter(
    { key: grantKey(printableId, hash) },
    null,
    1
  );
  const row = rows && rows[0];
  return !!row && Number(row.windowStart || 0) > Date.now();
}