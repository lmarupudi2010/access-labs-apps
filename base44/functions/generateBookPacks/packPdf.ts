import { PDFDocument, StandardFonts, rgb } from "npm:pdf-lib@1.17.1";

// Builds one printable activity pack for one book, straight from the book's own
// record: its title and author, its talk-about questions, its vocabulary words,
// and a drawing page. Nothing about the story is invented — pages are only built
// from fields the book already carries, and every pack ends with a drawing page
// that works for any title.

const W = 612; // US Letter, matching the catalogue's other printables
const H = 792;
const M = 56;

const INK = rgb(0.11, 0.168, 0.165);
const TEAL = rgb(0.176, 0.416, 0.416);
const AMBER = rgb(0.914, 0.635, 0.231);
const MUTED = rgb(0.361, 0.42, 0.416);
const CREAM = rgb(0.98, 0.976, 0.961);
const RULE = rgb(0.8, 0.79, 0.77);
const WHITE = rgb(1, 1, 1);
const BAND_TEXT = rgb(0.88, 0.94, 0.94);

// pdf-lib's built-in fonts are WinAnsi encoded: a curly quote is fine once
// folded to ASCII, anything else (emoji, non-Latin script) would throw and take
// the whole pack down, so it is dropped instead.
export function safeText(value: unknown): string {
  return String(value ?? "")
    .replace(/[\u2018\u2019\u201A\u201B]/g, "'")
    .replace(/[\u201C\u201D\u201E]/g, '"')
    .replace(/[\u2013\u2014\u2212]/g, "-")
    .replace(/\u2026/g, "...")
    .replace(/\u00A0/g, " ")
    .replace(/[^\x20-\x7E\u00A1-\u00FF]/g, "")
    .replace(/[ \t]+/g, " ")
    .trim();
}

export function packTitle(book: any): string {
  return `${safeText(book?.title) || "Story"} - Activity Pack`;
}

function wrap(text: string, font: any, size: number, maxWidth: number): string[] {
  const words = safeText(text).split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (line && font.widthOfTextAtSize(next, size) > maxWidth) {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function paragraph(
  page: any,
  text: string,
  opts: { x: number; y: number; font: any; size: number; color: any; maxWidth: number; lineHeight: number }
): number {
  let cursor = opts.y;
  for (const line of wrap(text, opts.font, opts.size, opts.maxWidth)) {
    page.drawText(line, { x: opts.x, y: cursor, size: opts.size, font: opts.font, color: opts.color });
    cursor -= opts.lineHeight;
  }
  return cursor;
}

function footer(page: any, fonts: any, index: number, total: number) {
  page.drawLine({
    start: { x: M, y: 46 },
    end: { x: W - M, y: 46 },
    thickness: 0.7,
    color: RULE,
  });
  page.drawText("accesslabsapps.com", { x: M, y: 30, size: 9, font: fonts.body, color: MUTED });
  const label = `Page ${index} of ${total}`;
  page.drawText(label, {
    x: W - M - fonts.body.widthOfTextAtSize(label, 9),
    y: 30,
    size: 9,
    font: fonts.body,
    color: MUTED,
  });
}

// The pages a title can actually support, in reading order.
export function packActivities(book: any) {
  const seen = new Set<string>();
  const questions: string[] = [];
  for (const raw of [...(book.thinking_questions || []), ...(book.discussionQuestions || [])]) {
    const text = safeText(raw);
    const key = text.toLowerCase();
    if (!text || seen.has(key)) continue;
    seen.add(key);
    questions.push(text);
    if (questions.length >= 5) break;
  }

  const words: string[] = [];
  const seenWords = new Set<string>();
  for (const raw of book.vocabulary_words || []) {
    const text = safeText(raw);
    const key = text.toLowerCase();
    if (!text || seenWords.has(key)) continue;
    seenWords.add(key);
    words.push(text);
    if (words.length >= 8) break;
  }

  const list: { kind: string; title: string; items: string[] }[] = [];
  if (questions.length) list.push({ kind: "questions", title: "Talk about the story", items: questions });
  if (words.length) list.push({ kind: "words", title: "Word play", items: words });
  // Fixed comprehension prompts, true of any story, so every pack has a writing
  // page even when a title carries no questions or vocabulary of its own.
  list.push({
    kind: "detective",
    title: "Story detective",
    items: ["The people in this story are", "It happens in", "The problem is", "How it ends"],
  });
  list.push({ kind: "draw", title: "Draw the best part", items: [] });
  return list;
}

function cover(doc: any, fonts: any, book: any, activities: { title: string }[], total: number) {
  const page = doc.addPage([W, H]);
  page.drawRectangle({ x: 0, y: 0, width: W, height: H, color: CREAM });

  const bandHeight = 236;
  page.drawRectangle({ x: 0, y: H - bandHeight, width: W, height: bandHeight, color: TEAL });
  page.drawRectangle({ x: 0, y: H - bandHeight - 6, width: W, height: 6, color: AMBER });

  page.drawText("ACTIVITY PACK", {
    x: M,
    y: H - 74,
    size: 11,
    font: fonts.bold,
    color: AMBER,
  });

  let y = paragraph(page, book.title || "Story activity pack", {
    x: M,
    y: H - 118,
    font: fonts.bold,
    size: 32,
    color: WHITE,
    maxWidth: W - M * 2,
    lineHeight: 36,
  });

  const byline = `Story by ${safeText(book.author) || "Access Labs Apps"}`;
  page.drawText(byline, { x: M, y: Math.max(H - bandHeight + 44, y - 4), size: 13, font: fonts.italic, color: BAND_TEXT });

  let cursor = H - bandHeight - 48;
  const ageLine = safeText(book.ageRange) || (book.age_min && book.age_max ? `Ages ${book.age_min}-${book.age_max}` : "");
  if (ageLine) {
    page.drawText(ageLine, { x: M, y: cursor, size: 12, font: fonts.bold, color: TEAL });
    cursor -= 30;
  }

  cursor = paragraph(page, "A printable pack made for this story: questions to talk about, words to practise, and a page to draw on.", {
    x: M,
    y: cursor,
    font: fonts.body,
    size: 13,
    color: INK,
    maxWidth: W - M * 2,
    lineHeight: 19,
  });
  cursor -= 26;

  // Bookplate: the one line a child writes their own name on.
  const cardTop = cursor;
  page.drawRectangle({
    x: M,
    y: cardTop - 96,
    width: W - M * 2,
    height: 96,
    color: WHITE,
    borderColor: RULE,
    borderWidth: 1,
  });
  page.drawText("This pack belongs to", {
    x: M + 22,
    y: cardTop - 34,
    size: 11,
    font: fonts.bold,
    color: MUTED,
  });
  page.drawLine({
    start: { x: M + 22, y: cardTop - 70 },
    end: { x: W - M - 22, y: cardTop - 70 },
    thickness: 0.9,
    color: RULE,
  });
  cursor = cardTop - 130;

  page.drawText("Inside this pack", { x: M, y: cursor, size: 13, font: fonts.bold, color: TEAL });
  cursor -= 26;
  activities.forEach((activity, i) => {
    page.drawText(`${i + 2}`, { x: M, y: cursor, size: 12, font: fonts.bold, color: AMBER });
    page.drawText(activity.title, { x: M + 22, y: cursor, size: 12, font: fonts.body, color: INK });
    cursor -= 22;
  });

  footer(page, fonts, 1, total);
  return page;
}

function activityPage(doc: any, fonts: any, activity: any, book: any, index: number, total: number) {
  const page = doc.addPage([W, H]);
  page.drawRectangle({ x: 0, y: 0, width: W, height: H, color: CREAM });
  page.drawRectangle({ x: 0, y: H - 12, width: W, height: 12, color: TEAL });

  page.drawText(activity.title, { x: M, y: H - 76, size: 26, font: fonts.bold, color: TEAL });

  const subtitles: Record<string, string> = {
    questions: "Read the story together, then talk about these. Grown-ups can write what your child says on the lines.",
    words: "Say each word, trace over it with a finger, then write it once on your own.",
    detective: "Write or draw what you noticed. Grown-ups can take the writing down for a younger reader.",
    draw: `Draw your favourite moment from ${safeText(book.title) || "the story"}, then tell someone about it.`,
  };

  let cursor = paragraph(page, subtitles[activity.kind] || "", {
    x: M,
    y: H - 104,
    font: fonts.italic,
    size: 12,
    color: MUTED,
    maxWidth: W - M * 2,
    lineHeight: 18,
  });
  cursor -= 26;

  if (activity.kind === "questions") {
    activity.items.forEach((question: string, i: number) => {
      if (cursor < 150) return;
      page.drawText(`${i + 1}.`, { x: M, y: cursor, size: 14, font: fonts.bold, color: AMBER });
      cursor = paragraph(page, question, {
        x: M + 24,
        y: cursor,
        font: fonts.body,
        size: 14,
        color: INK,
        maxWidth: W - M * 2 - 24,
        lineHeight: 19,
      });
      cursor -= 16;
      for (let line = 0; line < 2; line += 1) {
        page.drawLine({
          start: { x: M + 24, y: cursor },
          end: { x: W - M, y: cursor },
          thickness: 0.8,
          color: RULE,
        });
        cursor -= 26;
      }
      cursor -= 14;
    });
  }

  if (activity.kind === "words") {
    activity.items.forEach((word: string) => {
      if (cursor < 120) return;
      page.drawText(word, { x: M, y: cursor, size: 20, font: fonts.bold, color: INK });
      cursor -= 26;
      for (let line = 0; line < 2; line += 1) {
        page.drawLine({
          start: { x: M, y: cursor },
          end: { x: W - M, y: cursor },
          thickness: 0.8,
          color: RULE,
        });
        cursor -= 24;
      }
      cursor -= 12;
    });
  }

  if (activity.kind === "detective") {
    activity.items.forEach((prompt: string) => {
      if (cursor < 120) return;
      page.drawText(prompt, { x: M, y: cursor, size: 14, font: fonts.bold, color: INK });
      cursor -= 26;
      for (let line = 0; line < 2; line += 1) {
        page.drawLine({
          start: { x: M, y: cursor },
          end: { x: W - M, y: cursor },
          thickness: 0.8,
          color: RULE,
        });
        cursor -= 26;
      }
      cursor -= 14;
    });
  }

  if (activity.kind === "draw") {
    const boxTop = cursor - 6;
    const boxBottom = 168;
    page.drawRectangle({
      x: M,
      y: boxBottom,
      width: W - M * 2,
      height: Math.max(220, boxTop - boxBottom),
      color: WHITE,
      borderColor: TEAL,
      borderWidth: 1.2,
      borderDashArray: [6, 5],
    });
    page.drawText("My favourite part is", { x: M, y: 138, size: 12, font: fonts.bold, color: TEAL });
    for (let line = 0; line < 2; line += 1) {
      page.drawLine({
        start: { x: M, y: 116 - line * 26 },
        end: { x: W - M, y: 116 - line * 26 },
        thickness: 0.8,
        color: RULE,
      });
    }
  }

  footer(page, fonts, index, total);
}

export async function buildPackPdf(book: any): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const fonts = {
    body: await doc.embedFont(StandardFonts.Helvetica),
    bold: await doc.embedFont(StandardFonts.HelveticaBold),
    italic: await doc.embedFont(StandardFonts.HelveticaOblique),
  };

  const activities = packActivities(book);
  const total = activities.length + 1;

  doc.setTitle(packTitle(book));
  doc.setAuthor(safeText(book.author) || "Access Labs Apps");
  doc.setCreator("Access Labs Apps");
  doc.setProducer("Access Labs Apps");

  cover(doc, fonts, book, activities, total);
  activities.forEach((activity, i) => activityPage(doc, fonts, activity, book, i + 2, total));

  return await doc.save();
}