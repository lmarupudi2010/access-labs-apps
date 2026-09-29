// Validation and abuse guards shared by the site's public write endpoints
// (newsletter signups, contact messages, printable downloads). Every public
// form goes through these helpers so email format, length caps, the honeypot
// and a per-IP rate limit are enforced on the server, never only in the
// browser. No child data is accepted by any of them.

import { checkCallerRateLimit } from "./callerRateLimit.ts";

const EMAIL_RE = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+$/;
export const MAX_EMAIL = 254;

// Single-line field: control characters removed, whitespace collapsed, capped.
export function cleanLine(value: unknown, max = 120): string {
  if (typeof value !== "string") return "";
  return value
    .replace(/[\u0000-\u001F\u007F]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
}

// Multi-line field (message bodies): keeps line breaks, drops control chars.
export function cleanBlock(value: unknown, max = 2000): string {
  if (typeof value !== "string") return "";
  return value
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .trim()
    .slice(0, max);
}

export function isEmail(value: unknown): boolean {
  if (typeof value !== "string") return false;
  const v = value.trim();
  if (v.length < 5 || v.length > MAX_EMAIL) return false;
  return EMAIL_RE.test(v);
}

export function normaliseEmail(value: unknown): string {
  return isEmail(value) ? String(value).trim().toLowerCase() : "";
}

// Hidden inputs no human fills in. A filled honeypot means a bot: the caller is
// told everything succeeded, but nothing is stored and no link is returned.
export function honeypotTripped(payload: any): boolean {
  if (!payload || typeof payload !== "object") return false;
  return ["website", "company", "nickname", "url"].some((k) => cleanLine(payload[k], 80) !== "");
}

export function clientIp(req: Request): string {
  const first = String(
    req.headers.get("x-forwarded-for") ||
      req.headers.get("cf-connecting-ip") ||
      req.headers.get("x-real-ip") ||
      ""
  ).split(",")[0].trim();
  return first || "unknown";
}

export async function sha256Hex(input: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(input));
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

// Per-IP rate limit. Only a truncated hash of the address is ever persisted —
// the raw IP is never stored anywhere.
export async function allowRequest(
  base44: any,
  req: Request,
  { prefix, windowMs, max }: { prefix: string; windowMs: number; max: number }
): Promise<boolean> {
  const ipHash = (await sha256Hex(`ip:${clientIp(req)}`)).slice(0, 32);
  return checkCallerRateLimit(base44, ipHash, { prefix, windowMs, max });
}