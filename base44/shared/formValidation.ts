// Shared validation for the two public write paths (newsletter signup and the
// contact form). Both are unauthenticated, so every value is length-clamped and
// re-checked here on the server — the browser check is only a convenience.
// No field on either form asks for anything about a child.

export const LIMITS = {
  email: 254,
  name: 80,
  subject: 120,
  message: 4000,
  messageMin: 10,
  honeypot: 200,
};

export async function readJsonBody(req: Request): Promise<any> {
  try {
    const raw = await req.text();
    if (!raw || raw.length > 20000) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

// Trim, drop control characters, and clamp to the allowed length.
export function cleanText(value: unknown, max: number): string {
  if (typeof value !== "string") return "";
  const stripped = value.replace(/[\u0000-\u001f\u007f]/g, " ").trim();
  return stripped.slice(0, max);
}

// The hidden "website" input is invisible to people and filled in by bots.
export function isHoneypotFilled(body: any): boolean {
  return cleanText(body?.website, LIMITS.honeypot).length > 0;
}

// Returns the normalized lowercase address, or null when the format is wrong.
export function validateEmail(value: unknown): string | null {
  const candidate = cleanText(value, LIMITS.email).toLowerCase();
  if (!candidate || candidate.length > LIMITS.email) return null;
  if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(candidate)) return null;
  return candidate;
}