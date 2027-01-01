import React from "react";
import { BookOpen } from "lucide-react";
import { Image } from "@/components/ui/image";

// One two-page spread for the Read-to-Me reader — the page's illustration on
// the left, that same page's story text on the right, collapsing to a single
// column on small screens. The page is the brightest thing on screen: a warm
// cream paper with a faint grain, hairline border and soft multi-layer shadow.
//
// The text is always taken from the structured page records (BookPage text or
// the story blob), never read out of the picture. Author and page number sit at
// the foot of the text page, so nothing is printed over the picture.
//
// Every book keeps this model: the left page always carries a picture (the
// page's own art, or the book's own picture when a page has none yet) and the
// right page always carries that page's words.
//
// Every word is tappable: a tap hands the word and the sentence it sits in back
// to the reader, which opens the glossary card for it (see WordGlossaryCard).
function SpreadPage({
  page,
  pageIndex = 0,
  media = null,
  textStyles,
  author,
  activeSentence = -1,
  activeWord = -1,
  onWordTap = null,
  notice = null,
  onIllustrationTap = null,
  // A tap on a paragraph starts narration from that paragraph (long books).
  onParagraphTap = null,
  longForm = false,
  // A long book fills the height its reader gives it (the whole screen minus the
  // header and footer rows) instead of sizing itself to a share of the viewport.
  fill = false,
}) {
  // Every book uses the same page-flip model: the picture on the left, the
  // page's text on the right. A page with no art of its own falls back to the
  // picture its record already carries (the book's cover), so no title ever
  // drops to a text-only page.
  const illustration = (page && (page.ownIllustrationUrl || page.illustrationUrl)) || null;
  const hasLeftPage = Boolean(media || illustration);
  // The illustration's alt text is that page's own record; a page whose art has
  // no description yet still names itself and its page number.
  const illustrationAlt =
    (page && page.illustrationAlt) || `Illustration for page ${pageIndex + 1}`;
  const paragraphs = (page && page.paragraphs) || [];

  // Flatten sentence + word spans so karaoke indices match narration order.
  let flatSi = 0;
  let flatWi = 0;
  const renderedParagraphs = paragraphs.map((p, pi) => {
    // The paragraph's first word, so a tap can start the narration here.
    const paragraphWi = flatWi;
    const sentenceSpans = (p.sentences || []).map((s) => {
      const si = flatSi++;
      const words = s.split(/\s+/).filter(Boolean);
      const inner = words.map((w) => {
        const wi = flatWi++;
        return (
          <span
            key={wi}
            className="rs-word"
            data-wi={wi}
            data-active={wi === activeWord ? "1" : undefined}
            onClick={onWordTap ? () => onWordTap(wi, w, s) : undefined}
            style={onWordTap ? { cursor: "pointer" } : undefined}
          >
            {w}{" "}
          </span>
        );
      });
      return (
        <span
          key={si}
          className="rs-sentence"
          data-si={si}
          data-active={si === activeSentence ? "1" : undefined}
        >
          {inner}
        </span>
      );
    });
    return (
      <p
        key={pi}
        className={longForm ? "mb-5" : "mb-4"}
        data-pi={pi}
        onClick={onParagraphTap ? () => onParagraphTap(paragraphWi) : undefined}
        style={onParagraphTap ? { cursor: "pointer" } : undefined}
      >
        {sentenceSpans}
      </p>
    );
  });

  // Two columns from 900px up (illustration left, text right). Below that the
  // spread stacks in reading order — illustration, then text, then the page
  // controls underneath — so the picture is seen first on a phone. A long book
  // is one continuous page: no fixed share of the height, and no second scroll.
  const bookGrid = fill
    ? hasLeftPage
      ? "grid-cols-1 min-[900px]:grid-cols-2"
      : "grid-cols-1"
    : hasLeftPage
      ? "spread-fit"
      : "grid-cols-1 grid-rows-1";

  // The page's words: one block, used by both layouts.
  const pageBody = (
    <div className={`${textStyles.className} w-full`} style={textStyles.style}>
      {renderedParagraphs}
      {renderedParagraphs.length === 0 && (
        <div className="flex items-center justify-center py-10 text-[#5C6B6A]/40">
          <BookOpen className="w-6 h-6" strokeWidth={1.5} />
        </div>
      )}
      {notice}
    </div>
  );

  return (
    <div
      className={`spread ${hasLeftPage ? "" : "no-pic"} ${bookGrid} grid max-w-5xl w-full mx-auto ${
        fill
          ? "min-h-full"
          : "h-full min-[900px]:max-h-[760px]"
      } reader-paper reader-paper-grain overflow-hidden`}
    >
      {hasLeftPage && (
        <div
          className={`relative w-full bg-[#F2EDE2] flex items-center justify-center p-3 min-[900px]:p-6 ${
            fill ? "self-start" : "h-full overflow-hidden"
          }`}
        >
          {media ||
            (illustration && onIllustrationTap ? (
              // The picture itself opens enlarged, so a child can look closely.
              <button
                type="button"
                onClick={() => onIllustrationTap(illustration)}
                aria-label={`Enlarge the illustration on page ${pageIndex + 1}`}
                title="Enlarge the picture"
                className="flex cursor-zoom-in items-center justify-center w-full h-full rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A8842F]"
              >
                <Image
                  src={illustration}
                  alt={illustrationAlt}
                  className={`w-full object-contain object-center rounded-lg ${
                    fill ? "h-[34vh] min-[900px]:h-[62vh]" : "h-full"
                  }`}
                  fittingType="fit"
                  quality={95}
                />
              </button>
            ) : (
              <Image
                src={illustration}
                alt={illustrationAlt}
                className={`w-full object-contain object-center rounded-lg ${
                  fill ? "h-[34vh] min-[900px]:h-[62vh]" : "h-full"
                }`}
                fittingType="fit"
                quality={95}
              />
            ))}
        </div>
      )}
      {/* Story paper. A picture book keeps its own scroll area here, so the
          illustration never resizes to make room for a long page of text. A long
          book does not: picture and text are one page, moved by the reader's
          single scroll area, so there is only ever one scrollbar. */}
      <div
        className={`rs-paper txt relative flex flex-col ${
          fill ? "" : "h-full"
        } ${hasLeftPage ? "min-[900px]:border-l min-[900px]:border-[#00000010]" : ""}`}
      >
        {fill ? (
          <div className="px-6 sm:px-10 md:px-16 pt-6 sm:pt-10 md:pt-14">{pageBody}</div>
        ) : (
          <div
            className="reader-words flex-1 min-h-0 overflow-y-auto custom-scrollbar px-6 sm:px-10 md:px-16 pt-6 sm:pt-10 md:pt-14 pb-4"
          >
            {pageBody}
          </div>
        )}
        <div className="reader-words-foot mt-auto shrink-0 px-10 md:px-16 pb-5 pt-1 flex items-center justify-between">
          <span className="reader-meta text-[#5C6B6A]">
            {/* The page footer carries the author's name only: a printed
                watermark or site address is page furniture, never book text. */}
            {author || ""}
          </span>
          <span className="reader-meta normal-case text-[#5C6B6A]">Page {pageIndex + 1}</span>
        </div>
      </div>
    </div>
  );
}

// Memoized: this spread renders one span per word, so re-rendering it while
// narration starts, pauses or loads would churn the whole page for no visual
// change. Its props are kept referentially stable by the reader.
export default React.memo(SpreadPage);