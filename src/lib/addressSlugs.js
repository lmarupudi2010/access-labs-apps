// Readable addresses for records that have no stored slug.
//
// An app's address is derived from its own name ("Nutri Plan 360" →
// "nutri-plan-360"), so nothing is invented and the address reads like the app.
export function appSlug(app) {
  return String(app?.name || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

// A record id is a 24-character hex string; a slug is anything else. Used to tell
// a legacy /{record id} address from a named one.
export function looksLikeRecordId(value) {
  return /^[0-9a-f]{24}$/i.test(String(value || ""));
}