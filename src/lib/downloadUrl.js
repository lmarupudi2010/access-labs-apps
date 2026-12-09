// A Google Drive "uc?export=download" link often hangs instead of starting the
// file. The same file id on the usercontent host, with the confirm flag, is the
// download the Drive page itself uses. Every other address is left unchanged.

export function publicDownloadUrl(url) {
  const raw = String(url || "").trim();
  if (!raw) return "";
  let parsed;
  try {
    parsed = new URL(raw);
  } catch {
    return raw;
  }
  const host = parsed.hostname.toLowerCase().replace(/^www\./, "");
  if (host !== "drive.google.com" && host !== "docs.google.com") return raw;
  const fromPath = parsed.pathname.match(/\/file\/d\/([^/]+)/);
  const id = parsed.searchParams.get("id") || (fromPath ? fromPath[1] : "");
  if (!id) return raw;
  const isDownload =
    parsed.pathname === "/uc" ||
    parsed.searchParams.has("export") ||
    parsed.pathname.includes("/file/d/");
  if (!isDownload) return raw;
  return `https://drive.usercontent.google.com/download?id=${encodeURIComponent(id)}&export=download&confirm=t`;
}
