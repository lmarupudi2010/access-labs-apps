import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';

// "Thought for the day" — the affirmation sentences out of one book's own pages.
//
// The block belongs to the English edition of Life of Positive Thinking and
// Growth only, so the book is fixed here: the caller names no book, and the
// function reads no other book's pages. A book's page text is admin-only, and
// the book page that shows this card is public, so the read runs on the service
// role and returns nothing but the matched sentences — no page text, no ids.
const BOOK_ID = "6aff70e9658c203e9267b62a";

// A sentence is affirmation-style when it opens with one of these.
const OPENERS = ["I am learning", "I am", "I can", "I will", "I choose", "I deserve", "I get to", "My "];

// Block-level tags end a sentence, so a heading above a paragraph is never glued
// onto it.
const BLOCK_TAGS = /<\/?(?:p|div|h[1-6]|li|ul|ol|br|blockquote|section|article|table|thead|tbody|tr|td|figure|figcaption)\b[^>]*>/gi;
// A sentence ends at its full stop, question mark or exclamation mark, with any
// closing quote that follows it.
const SENTENCE = /[^.!?]+[.!?]+[\u201d"')\]]?/g;
const ENDS_SENTENCE = /[.!?][\u201d"')\]]?$/;
// "I can't…" and "My friend didn't…" are the book's examples of the thoughts it
// is answering, not affirmations, so they are left out.
const NEGATED = /\b(can\u2019t|can't|cannot|don\u2019t|don't|didn\u2019t|didn't|won\u2019t|won't|isn\u2019t|isn't|aren\u2019t|aren't|doesn\u2019t|doesn't|wasn\u2019t|wasn't|weren\u2019t|weren't|hasn\u2019t|hasn't|haven\u2019t|haven't|shouldn\u2019t|shouldn't|couldn\u2019t|couldn't|wouldn\u2019t|wouldn't)\b/i;
// The book sets many of its affirmations against the unkind thought they answer
// ("Keepers often sound like…" / "Releasers often sound like…"), and some of
// those bad examples open like an affirmation: "My worth expires when I gain
// weight." Such a sentence is never shown. A single negative-framing word is
// enough to turn it away, because no affirmation the book prints contains one.
const NEGATIVE_FRAMING = /\b(expires?|expiring|worthless|worth less|not good enough|not enough|irredeemable|nothing|nobody|no one|never|failure|hopeless|unlovable|unworthy|shame|ashamed|hate|ugly|stupid|lazy|broken|unfixable)\b/i;
// Sentences that open like an affirmation but which the book uses as something
// else: a boundary script said to another person, a description of a feeling, an
// anecdote from the author's own life. Written here in lower case, exactly as the
// book prints them.
const NOT_AFFIRMATIONS = new Set([
  "my answer is still no.",
  "my heart raced from exhilaration, not caffeine.",
  "my chest feels tight.",
]);
// A sentence is often printed inside quotation marks, and sometimes the opening
// mark is lost to the page's own line break, which would leave a dangling quote
// on the card. Only the marks around the words are trimmed: the words inside are
// shown exactly as they are written.
const LEADING_MARKS = /^[\s\u201c\u201d"'\u2018\u2019]+/;
const TRAILING_MARKS = /[\s\u201c\u201d"'\u2018\u2019]+$/;
const MIN_LENGTH = 20;
const MAX_LENGTH = 140;

function plainText(html: unknown): string {
  return String(html || "")
    .replace(BLOCK_TAGS, "\n")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#0?39;|&rsquo;|&lsquo;/gi, "'")
    .replace(/&ldquo;/gi, "\u201c")
    .replace(/&rdquo;/gi, "\u201d");
}

// Every affirmation-style sentence in the book, in page order, de-duplicated.
function collect(pages: Array<{ pageText?: string }>): string[] {
  const seen = new Set<string>();
  const found: string[] = [];
  for (const page of pages) {
    for (const line of plainText(page.pageText).split("\n")) {
      for (const chunk of line.match(SENTENCE) || []) {
        const sentence = chunk.replace(/\s+/g, " ").trim();
        if (!sentence || !ENDS_SENTENCE.test(sentence)) continue;
        const text = sentence.replace(LEADING_MARKS, "").replace(TRAILING_MARKS, "");
        if (text.length < MIN_LENGTH || text.length > MAX_LENGTH) continue;
        if (!OPENERS.some((opener) => text.startsWith(opener))) continue;
        if (NEGATED.test(text)) continue;
        if (NEGATIVE_FRAMING.test(text)) continue;
        if (NOT_AFFIRMATIONS.has(text.toLowerCase())) continue;
        // The same affirmation is printed with and without quotation marks on
        // different pages; one entry covers both, kept exactly as first written.
        const key = text.toLowerCase();
        if (seen.has(key)) continue;
        seen.add(key);
        found.push(text);
      }
    }
  }
  return found;
}

export default async function (req: Request): Promise<Response> {
  try {
    const base44 = createClientFromRequest(req);
    const pages = await base44.asServiceRole.entities.BookPage.filter(
      { bookId: BOOK_ID },
      "pageNumber",
      1000
    );
    const list = Array.isArray(pages) ? pages : pages?.items || [];
    const affirmations = collect(list);
    return Response.json(
      { affirmations },
      { headers: { "Cache-Control": "public, max-age=3600" } }
    );
  } catch (error) {
    console.error("thoughtForTheDay failed:", (error as Error)?.message);
    return Response.json({ error: "Could not read the affirmations" }, { status: 500 });
  }
}