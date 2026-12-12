// Dependency-free HTML sanitizer and URL-scheme guards used to neutralize
// stored XSS from entity-provided rich-text fields (Book/App specs, storyText,
// BlogPost.body) and to validate external navigation URLs (readAlongUrl).

// Strict http/https check — for navigation targets (window.location.href) and
// external link hrefs where only absolute web URLs make sense.
export function isHttpUrl(url) {
  if (typeof url !== "string") return false;
  return /^https?:\/\//i.test(url.trim());
}

// Broader safe-URL check — allows http/https/mailto/tel and same-origin
// relative URLs (/, #, ?). Used when sanitizing href/src attributes on
// user-supplied HTML, where relative links are legitimate.
export function isSafeUrl(url) {
  if (typeof url !== "string") return false;
  const t = url.trim();
  if (!t || t.length > 2000) return false;
  if (/[\u0000-\u001F\u007F]/.test(t) || t.includes("\\")) return false;
  if (t.startsWith("#")) return true;
  if (t.startsWith("?") && !t.startsWith("//")) return true;
  // A leading slash is a same-site path. "//host" is a protocol-relative URL
  // and must not pass as a relative link.
  if (t.startsWith("/") && !t.startsWith("//")) return true;
  return /^(https?|mailto|tel):/i.test(t);
}

const HTML_ESCAPES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };

// Without a DOM parser the markup cannot be checked, so it is shown as text.
function escapeHtml(input) {
  return String(input).replace(/[&<>"']/g, (ch) => HTML_ESCAPES[ch]);
}

const DANGEROUS_TAGS = [
  "script", "style", "iframe", "object", "embed", "link", "meta", "base",
  "noscript", "template", "frame", "frameset", "applet",
  "form", "input", "button", "textarea", "select", "option",
];

const URL_ATTRS = [
  "href", "src", "xlink:href", "action", "formaction", "background",
  "poster", "data", "srcset", "cite",
];

// Strips scripts, event-handler attributes, and unsafe URL schemes from an
// HTML string, returning safe HTML safe to inject via dangerouslySetInnerHTML.
export function sanitizeHtml(input) {
  if (!input || typeof input !== "string") return "";
  if (typeof window === "undefined" || typeof DOMParser === "undefined") return escapeHtml(input);
  const doc = new DOMParser().parseFromString(input, "text/html");

  for (const tag of DANGEROUS_TAGS) {
    doc.querySelectorAll(tag).forEach((el) => el.remove());
  }

  doc.querySelectorAll("*").forEach((el) => {
    for (const attr of Array.from(el.attributes || [])) {
      const name = attr.name.toLowerCase();
      if (name.startsWith("on")) {
        el.removeAttribute(attr.name);
      } else if (URL_ATTRS.includes(name)) {
        // srcset is comma/space separated URLs — check each token.
        const values = name === "srcset" ? attr.value.split(/\s|,/).filter(Boolean) : [attr.value];
        const ok = values.every((v) => isSafeUrl(v));
        if (!ok) el.removeAttribute(attr.name);
      } else if (name === "style") {
        // Block expression()/javascript: in inline styles.
        if (/expression|javascript:/i.test(attr.value)) el.removeAttribute(attr.name);
      }
    }
  });

  return doc.body ? doc.body.innerHTML : "";
}