// Browser fallback: read story words out of the signed Complete PDF when the
// reader pages arrived with pictures and no text, or with no pages at all.
// The words come from that PDF only.

const MIN_WORDS = 5;
const COPYRIGHT = /(©|\(c\)\s*\d{4}|all rights reserved|isbn|printed in the|first edition)/i;
const FRONT_MATTER = /^(about the (tale|story|book)|meet the characters|how to (read|use|share)|a note (to|for|on)|dedication|contents|also by|other books)/i;
const BACK_MATTER = /^(discussion questions|talk about|thinking questions|questions (to|for)|glossary|vocabulary|word (list|bank)|about the author|follow.?up activities|activity|activities|notes|what we learn|more books)/i;

function words(value) {
  return String(value || "").trim().split(/\s+/).filter(Boolean).length;
}

function isTitlePage(text) {
  const tokens = String(text || "").split(/\s+/).filter(Boolean);
  if (tokens.length < 6) return false;
  const singles = tokens.filter((token) => token.length === 1).length;
  return singles / tokens.length > 0.2;
}

function escapeHtml(value) {
  return String(value || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

export function rawPagesNeedText(pages) {
  const story = (pages || []).filter((page) => Number(page?.pageNumber) > 0);
  if (!story.length) return true;
  return story.every((page) => !String(page?.pageText || "").replace(/<[^>]+>/g, " ").trim());
}

export async function storyPagesFromBrowserPdf(url) {
  const href = String(url || "").trim();
  if (!/^https?:\/\//i.test(href)) return [];
  const lib = await import("pdfjs-dist");
  lib.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
  const doc = await lib.getDocument({ url: href }).promise;
  const raw = [];
  const limit = Math.min(doc.numPages, 160);
  for (let n = 1; n <= limit; n += 1) {
    const page = await doc.getPage(n);
    const content = await page.getTextContent();
    const text = (content.items || [])
      .map((item) => (typeof item.str === "string" ? item.str : ""))
      .join(" ")
      .replace(/\s+/g, " ")
      .trim();
    page.cleanup();
    if (words(text) < MIN_WORDS || COPYRIGHT.test(text)) continue;
    raw.push({ page: n, text });
  }
  await doc.destroy();

  let start = 0;
  while (start < raw.length && (FRONT_MATTER.test(raw[start].text) || isTitlePage(raw[start].text))) {
    start += 1;
  }
  const backAt = raw.findIndex((page, index) => index > start && BACK_MATTER.test(page.text));
  const end = backAt > start ? backAt - 1 : raw.length - 1;
  const story = end >= start ? raw.slice(start, end + 1) : [];
  return story.map((page) => ({
    pdfPage: page.page,
    pageText: `<p>${escapeHtml(page.text)}</p>`,
  }));
}
