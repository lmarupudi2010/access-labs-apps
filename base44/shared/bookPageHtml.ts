// Professional book page HTML generator.
// Produces print-quality reader HTML with:
//   - Themed backgrounds matching each scene's mood
//   - Modern double-line borders (thick outer + thin inner) on text pages
//   - Circled page numbers (font 14px)
//   - Larger story text (24px / 1.5rem)
//   - Alternating image → text facing spreads
//   - Copyright page with larger text
//   - Back cover with barcode placeholder + website URL + author story
//
// The generated HTML is self-contained (embedded CSS) and uses <p> tags
// for story text so the reader's extractParagraphs/splitSentences can
// parse it for read-along word highlighting.

export const WEBSITE_URL = "www.accesslabsapps.com";
export const PUBLISHER = "Access Labs Apps";

// Scene mood themes — each maps to a background gradient and border color.
const THEMES: Record<string, { bg: string; border: string; accent: string }> = {
  bedtime: { bg: "linear-gradient(135deg, #EDE7F6 0%, #E8EAF6 100%)", border: "#7E57C2", accent: "#5E35B1" },
  adventure: { bg: "linear-gradient(135deg, #FFF3E0 0%, #FFE0B2 100%)", border: "#E9A23B", accent: "#D4842A" },
  nature: { bg: "linear-gradient(135deg, #E8F5E9 0%, #F1F8E9 100%)", border: "#4CAF50", accent: "#388E3C" },
  learning: { bg: "linear-gradient(135deg, #E0F7FA 0%, #E1F5FE 100%)", border: "#2D6A6A", accent: "#1A4D4D" },
  calm: { bg: "linear-gradient(135deg, #E8F0FE 0%, #F0E8FE 100%)", border: "#6B7FB3", accent: "#4A5F9F" },
  default: { bg: "linear-gradient(135deg, #FAF9F5 0%, #F5F0E8 100%)", border: "#2D6A6A", accent: "#1C2B2A" },
};

// Pick a theme based on page text keywords.
export function pickTheme(text: string): string {
  const t = (text || "").toLowerCase();
  if (/sleep|dream|night|bed|calm|rest|quiet|peaceful|moon|star|lullaby|cozy/.test(t)) return "bedtime";
  if (/adventure|explore|journey|discover|brave|quest|map|treasure|sail|climb/.test(t)) return "adventure";
  if (/tree|forest|garden|flower|bird|animal|nature|leaf|river|mountain|bunny|rabbit|bear/.test(t)) return "nature";
  if (/learn|school|count|alphabet|shape|color|puzzle|think|wonder|discover|mind/.test(t)) return "learning";
  if (/happy|smile|laugh|play|fun|joy|friend|share|kind|love|heart/.test(t)) return "calm";
  return "default";
}

function esc(s: string): string {
  return String(s || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

// Strip HTML tags to get plain text for theme detection.
function plainText(html: string): string {
  return String(html || "").replace(/<[^>]+>/g, " ").trim();
}

// Embedded CSS — shared across all pages in the book.
const EMBEDDED_CSS = `
<style data-book-publish>
  .book-page {
    width: 100%;
    min-height: 100vh;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    box-sizing: border-box;
    position: relative;
    font-family: 'Inter', ui-sans-serif, system-ui, sans-serif;
    page-break-after: always;
    overflow: hidden;
  }
  .book-page.image-page { padding: 0; }
  .book-page.image-page .page-image {
    width: 100%; height: 100%; object-fit: cover; display: block;
  }
  .book-page.text-page { padding: 48px 56px; }
  .book-page.text-page .page-border {
    width: 100%; max-width: 640px;
    border: 4px solid var(--theme-border);
    outline: 1px solid var(--theme-border);
    outline-offset: 8px;
    border-radius: 16px;
    padding: 40px 44px;
    background: rgba(255, 255, 255, 0.55);
    backdrop-filter: blur(6px);
  }
  .book-page .story-text {
    font-size: 1.5rem;
    line-height: 1.8;
    color: #1C2B2A;
    text-align: center;
    margin: 0;
  }
  .book-page .story-text p { margin: 1rem 0; }
  .book-page .page-number {
    position: absolute;
    bottom: 28px;
    left: 50%;
    transform: translateX(-50%);
    width: 32px; height: 32px;
    border: 2px solid var(--theme-border);
    border-radius: 50%;
    display: flex; align-items: center; justify-content: center;
    font-size: 14px; font-weight: 600;
    color: var(--theme-accent);
    background: rgba(255, 255, 255, 0.7);
  }
  .book-page.cover-page, .book-page.copyright-page, .book-page.backcover-page {
    padding: 48px;
  }
  .book-page .cover-image {
    width: 100%; max-width: 500px; border-radius: 16px;
    box-shadow: 0 20px 50px -20px rgba(0,0,0,0.3);
  }
  .book-page .cover-title {
    font-size: 2.5rem; font-weight: 800; text-align: center;
    color: #1C2B2A; margin: 24px 0 8px;
  }
  .book-page .cover-author {
    font-size: 1.25rem; font-weight: 500; text-align: center;
    color: #5C6B6A;
  }
  .book-page .copyright-box {
    max-width: 520px; text-align: center;
    font-size: 1rem; line-height: 1.7; color: #1C2B2A;
  }
  .book-page .copyright-box strong { font-weight: 700; }
  .book-page .backcover-box {
    max-width: 560px; text-align: center;
    font-size: 1.125rem; line-height: 1.7; color: #1C2B2A;
  }
  .book-page .barcode-area {
    display: flex; align-items: flex-end; justify-content: space-between;
    width: 100%; max-width: 560px; margin-top: 32px;
  }
  .book-page .barcode {
    width: 144px; height: 86px;
    background: #fff; border: 1px solid #ccc;
    display: flex; align-items: center; justify-content: center;
    font-size: 10px; color: #999; letter-spacing: 1px;
  }
  .book-page .barcode-bars {
    display: flex; align-items: flex-end; height: 60px; gap: 1px;
  }
  .book-page .barcode-bars span {
    display: block; width: 2px; background: #1C2B2A;
  }
  .book-page .website-url {
    font-size: 0.875rem; font-weight: 600; color: #2D6A6A;
  }
  .theme-bedtime { --theme-border: #7E57C2; --theme-accent: #5E35B1; background: linear-gradient(135deg, #EDE7F6 0%, #E8EAF6 100%); }
  .theme-adventure { --theme-border: #E9A23B; --theme-accent: #D4842A; background: linear-gradient(135deg, #FFF3E0 0%, #FFE0B2 100%); }
  .theme-nature { --theme-border: #4CAF50; --theme-accent: #388E3C; background: linear-gradient(135deg, #E8F5E9 0%, #F1F8E9 100%); }
  .theme-learning { --theme-border: #2D6A6A; --theme-accent: #1A4D4D; background: linear-gradient(135deg, #E0F7FA 0%, #E1F5FE 100%); }
  .theme-calm { --theme-border: #6B7FB3; --theme-accent: #4A5F9F; background: linear-gradient(135deg, #E8F0FE 0%, #F0E8FE 100%); }
  .theme-default { --theme-border: #2D6A6A; --theme-accent: #1C2B2A; background: linear-gradient(135deg, #FAF9F5 0%, #F5F0E8 100%); }
</style>
`;

// Generate barcode bars (visual placeholder — real barcode needs EAN-13 from ISBN).
function barcodeSvg(isbn: string): string {
  const seed = (isbn || "0000000000000").replace(/[^0-9]/g, "").padEnd(13, "0");
  const bars: string[] = [];
  for (let i = 0; i < 59; i++) {
    const h = 30 + ((parseInt(seed[i % seed.length] || "0") + i * 3) % 30);
    bars.push(`<span style="height:${h}px"></span>`);
  }
  return `<div class="barcode"><div class="barcode-bars">${bars.join("")}</div></div>`;
}

// --- Page generators ---

export function coverPageHtml(book: any): string {
  const cover = book.coverImageUrl
    ? `<img class="cover-image" src="${esc(book.coverImageUrl)}" alt="${esc(book.title)}" />`
    : "";
  return `<div class="book-page theme-default cover-page">
    ${cover}
    <h1 class="cover-title">${esc(book.title)}</h1>
    <p class="cover-author">by ${esc(book.author || "Namu Marupudi")}</p>
  </div>`;
}

export function copyrightPageHtml(book: any, publicationDate: string): string {
  const year = new Date(publicationDate || Date.now()).getFullYear();
  const isbn = book.isbn || "[ISBN-13]";
  return `<div class="book-page theme-default copyright-page">
    <div class="copyright-box">
      <p>© ${year} ${esc(PUBLISHER)}</p>
      <p>All rights reserved.</p>
      <p>&nbsp;</p>
      <p>Published by <strong>${esc(PUBLISHER)}</strong></p>
      <p class="website-url">${esc(WEBSITE_URL)}</p>
      <p>&nbsp;</p>
      <p>ISBN: ${esc(isbn)}</p>
      <p>Printed in the United States and globally<br>via IngramSpark and Amazon KDP Print.</p>
      <p>&nbsp;</p>
      <p>No part of this book may be reproduced or<br>transmitted in any form without written permission<br>from the publisher.</p>
      <p>&nbsp;</p>
      <p>First Printing: ${esc(publicationDate || year)}</p>
    </div>
  </div>`;
}

export function authorStoryPageHtml(book: any): string {
  const bio = book.description || book.specs || "";
  return `<div class="book-page theme-default copyright-page">
    <div class="copyright-box">
      <h2 style="font-size:1.5rem;font-weight:700;margin-bottom:1rem;">About the Author</h2>
      <p>${esc(bio || "Namu Marupudi is a children's author dedicated to creating stories that enrich the modern home.")}</p>
      <p>&nbsp;</p>
      <p style="font-size:0.9rem;color:#5C6B6A;">${esc(PUBLISHER)} — enriching the modern home with family safety tools, children's literature, and creative printables.</p>
      <p class="website-url" style="margin-top:0.5rem;">${esc(WEBSITE_URL)}</p>
    </div>
  </div>`;
}

export function textPageHtml(pageText: string, pageNumber: number, themeName: string): string {
  const theme = THEMES[themeName] || THEMES.default;
  // Wrap raw text in <p> tags if it isn't already HTML.
  const html = /<[a-z][\s\S]*>/i.test(pageText || "")
    ? pageText
    : `<p>${esc(pageText || "")}</p>`;
  return `<div class="book-page theme-${themeName} text-page">
    <div class="page-border">
      <div class="story-text">${html}</div>
    </div>
    <div class="page-number">${pageNumber}</div>
  </div>`;
}

export function imagePageHtml(illustrationUrl: string, altText: string): string {
  if (!illustrationUrl) return "";
  return `<div class="book-page theme-default image-page">
    <img class="page-image" src="${esc(illustrationUrl)}" alt="${esc(altText)}" />
  </div>`;
}

export function backCoverHtml(book: any): string {
  const desc = book.description || "";
  const isbn = book.isbn || "";
  return `<div class="book-page theme-default backcover-page">
    <div class="backcover-box">
      <p>${esc(desc || "A delightful story from Access Labs Apps.")}</p>
    </div>
    <div class="barcode-area">
      ${barcodeSvg(isbn)}
      <div style="text-align:right;">
        <p style="font-weight:700;font-size:1rem;margin:0;">${esc(PUBLISHER)}</p>
        <p class="website-url">${esc(WEBSITE_URL)}</p>
      </div>
    </div>
  </div>`;
}

// --- Complete book HTML generator ---

export interface BookPageData {
  pageNumber: number;
  pageText: string;
  illustrationUrl: string;
}

export function generateBookHtml(book: any, pages: BookPageData[], publicationDate: string): string {
  const parts: string[] = [EMBEDDED_CSS];

  // 1. Cover page
  parts.push(coverPageHtml(book));

  // 2. Copyright page
  parts.push(copyrightPageHtml(book, publicationDate));

  // 3. Author story page
  parts.push(authorStoryPageHtml(book));

  // 4. Story spreads — alternate image → text
  const storyPages = (pages || []).filter((p) => (p.pageNumber || 0) > 0).sort((a, b) => (a.pageNumber || 0) - (b.pageNumber || 0));
  for (const p of storyPages) {
    const theme = pickTheme(plainText(p.pageText));
    // Image page (if illustration exists)
    if (p.illustrationUrl) {
      parts.push(imagePageHtml(p.illustrationUrl, book.title));
    }
    // Text page with themed background + border + circled page number
    parts.push(textPageHtml(p.pageText, p.pageNumber, theme));
  }

  // 5. Back cover
  parts.push(backCoverHtml(book));

  return parts.join("\n");
}

// Chunk the HTML into pieces of max `maxLen` chars, splitting at </div> boundaries.
export function chunkHtml(html: string, maxLen = 19000): string[] {
  if (html.length <= maxLen) return [html];
  const chunks: string[] = [];
  let pos = 0;
  while (pos < html.length) {
    if (html.length - pos <= maxLen) {
      chunks.push(html.slice(pos));
      break;
    }
    let end = pos + maxLen;
    const lastDiv = html.lastIndexOf("</div>", end);
    if (lastDiv > pos + 1000) end = lastDiv + 6;
    chunks.push(html.slice(pos, end));
    pos = end;
  }
  return chunks;
}