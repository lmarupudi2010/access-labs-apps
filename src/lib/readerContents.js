// Chapter openings for a long book's contents drawer.
//
// An extracted PDF page carries no structure, so a chapter opening is recognised
// by its own first line: a chapter number, or a front/back-matter heading. The
// line has to be short — a table-of-contents entry that happens to start with
// "Chapter 15 — ..." runs long and is therefore not mistaken for the chapter.
const HEADINGS = [
  { re: /^chapter\s+(\d+)\b/i, label: (m) => `Chapter ${m[1]}` },
  { re: /^అధ్యాయం\s*(\d+)/, label: (m) => `అధ్యాయం ${m[1]}` },
  {
    re: /^(introduction|foreword|preface|prologue|epilogue|conclusion|afterword|appendix)\b/i,
    label: (m) => m[1].charAt(0).toUpperCase() + m[1].slice(1).toLowerCase(),
  },
  { re: /^(పరిచయం|ముందుమాట|ముగింపు|ఉపసంహారం)/, label: (m) => m[1] },
];

const MAX_HEADING_LENGTH = 44;

function headingOf(page) {
  const paragraphs = page?.paragraphs || [];
  const first = String(paragraphs[0]?.text || "").trim();
  if (!first || first.length > MAX_HEADING_LENGTH) return null;
  for (const { re, label } of HEADINGS) {
    const match = first.match(re);
    if (!match) continue;
    // A chapter's own subtitle sits on the next line and is worth showing.
    const subtitle = String(paragraphs[1]?.text || "").trim();
    const suffix =
      subtitle && subtitle.length <= 80 && !/[.!?…]$/.test(subtitle) ? `: ${subtitle}` : "";
    return `${label(match)}${suffix}`;
  }
  return null;
}

export function chapterOpenings(pages) {
  const out = [];
  (pages || []).forEach((page, index) => {
    const label = headingOf(page);
    if (label) out.push({ index, pageNumber: page.pageNumber || index + 1, label });
  });
  return out;
}