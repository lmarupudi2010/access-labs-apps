import React from "react";
import { BookOpen } from "lucide-react";
import { Image } from "@/components/ui/image";

// One two-page spread for the Read-to-Me reader — the same layout the art-book
// flip engine uses: the page's illustration on the left, that same page's story
// text on the right, collapsing to a single column on small screens.
//
// The text is always taken from the structured page records (BookPage text or
// the story blob), never read out of the picture.
//
// If the page has no illustration of its own, the text is centred full-width
// instead of being paired with a mismatched image (e.g. the book cover).
function SpreadPage({
  page,
  pageIndex = 0,
  media = null,
  textStyles,
  activeSentence = -1,
  activeWord = -1,
  onWordClick = null,
  hasWordTimings = false,
  notice = null,
}) {
  const illustration = (page && page.ownIllustrationUrl) || null;
  const hasLeftPage = Boolean(media || illustration);
  const paragraphs = (page && page.paragraphs) || [];

  // Flatten sentence + word spans so karaoke indices match narration order.
  let flatSi = 0;
  let flatWi = 0;
  const renderedParagraphs = paragraphs.map((p, pi) => {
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
            onClick={hasWordTimings && onWordClick ? () => onWordClick(wi) : undefined}
            style={hasWordTimings && onWordClick ? { cursor: "pointer" } : undefined}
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
      <p key={pi} className="mb-4">
        {sentenceSpans}
      </p>
    );
  });

  // The open book: one card, with the illustration half and the story-paper half
  // side by side on wide screens. A page with no art of its own is the story paper
  // alone. On phones the halves stack, the picture taking the upper share.
  const bookGrid = hasLeftPage
    ? "grid-cols-1 grid-rows-[38%_62%] md:grid-cols-2 md:grid-rows-1"
    : "grid-cols-1 grid-rows-1";

  return (
    <div
      className={`spread ${hasLeftPage ? "" : "no-pic"} ${bookGrid} grid max-w-5xl w-full mx-auto h-[70vh] min-h-[500px] max-h-[700px] bg-amber-50/40 rounded-3xl shadow-2xl border border-stone-200/60 overflow-hidden`}
    >
      {hasLeftPage && (
        <div className="relative h-full w-full bg-[#F5F2EB] flex items-center justify-center p-4 md:p-6 overflow-hidden">
          {media || (
            <Image
              src={illustration}
              alt={`Illustration for page ${pageIndex + 1}`}
              className="w-full h-full object-contain object-center rounded-xl transition-all duration-300"
              fittingType="fit"
            />
          )}
        </div>
      )}
      {/* Story paper. Only this column scrolls when the page's text is long, so the
          illustration never resizes to make room for it. The fold between the two
          pages is the inset shadow down this column's spine edge. */}
      <div
        className={`rs-paper txt h-full p-8 md:p-12 flex flex-col justify-center overflow-y-auto custom-scrollbar bg-[#FFFDF9] ${
          hasLeftPage
            ? "md:border-l md:border-stone-200/80 md:shadow-[inset_12px_0_15px_-10px_rgba(0,0,0,0.06)]"
            : ""
        }`}
      >
        <div className={`${textStyles.className} my-auto w-full`} style={textStyles.style}>
          {renderedParagraphs}
          {renderedParagraphs.length === 0 && (
            <div className="flex items-center justify-center py-10 text-muted-foreground/40">
              <BookOpen className="w-6 h-6" />
            </div>
          )}
          {notice}
        </div>
      </div>
    </div>
  );
}

// Memoized: this spread renders one span per word, so re-rendering it while
// narration starts, pauses or loads would churn the whole page for no visual
// change. Its props are kept referentially stable by the reader.
export default React.memo(SpreadPage);