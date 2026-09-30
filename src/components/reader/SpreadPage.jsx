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
  theme,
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

  return (
    <div className={`spread ${hasLeftPage ? "" : "no-pic"}`}>
      {hasLeftPage && (
        <div className="pic flex items-center justify-center">
          {media || (
            <Image
              src={illustration}
              alt={`Illustration for page ${pageIndex + 1}`}
              className="w-full h-full"
              fittingType="fit"
            />
          )}
        </div>
      )}
      <div
        className="txt rounded-2xl"
        style={{
          border: `4px solid ${theme.border}`,
          outline: `1px solid ${theme.border}`,
          outlineOffset: "6px",
          background: "rgba(255, 255, 255, 0.6)",
          backdropFilter: "blur(6px)",
          padding: "1.5rem",
        }}
      >
        <div {...textStyles}>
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