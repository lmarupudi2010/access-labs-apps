import React from "react";
import SpreadPage from "@/components/reader/SpreadPage";

// One spread of the page-by-page reader: the incoming spread plus, while a
// turn is animating, the outgoing one cross-fading away above it. Pages
// without their own art render text-only (SpreadPage handles that). The page
// number now sits on the page itself, so the old circle under the spread is
// gone.
export default function ReaderStage({
  page,
  pageIndex,
  outgoingPage,
  flip,
  media,
  theme,
  textStyles,
  author,
  activeSentence,
  activeWord,
  onWordTap,
  notice,
  onIllustrationTap,
  onTouchStart,
  onTouchEnd,
  onStageClick,
  longForm = false,
  onParagraphTap = null,
  fill = false,
}) {
  return (
    <div className={fill ? "rs-page-enter w-full h-full min-h-0" : "rs-page-enter w-full"}>
      <div
        className={fill ? "spread-stage h-full min-h-0" : "spread-stage"}
        onTouchStart={onTouchStart}
        onTouchEnd={onTouchEnd}
        onClick={onStageClick}
      >
        {/* Incoming spread — rendered first so karaoke queries always find the
            visible page's spans during a turn. */}
        <div
          key={`cur-${pageIndex}`}
          className={`spread-layer ${flip && flip.dir === "bwd" ? "flip-in" : ""}`}
        >
          <SpreadPage
            page={page}
            pageIndex={pageIndex}
            media={media}
            textStyles={textStyles}
            author={author}
            activeSentence={activeSentence}
            activeWord={activeWord}
            onWordTap={onWordTap}
            notice={notice}
            onIllustrationTap={onIllustrationTap}
            longForm={longForm}
            onParagraphTap={onParagraphTap}
            fill={fill}
          />
        </div>
        {/* Outgoing spread, cross-fading away above the incoming one. */}
        {outgoingPage && flip && (
          <div
            key={`out-${flip.from}`}
            className={`spread-layer ${flip.dir === "fwd" ? "flip-out" : ""}`}
            aria-hidden="true"
          >
            <SpreadPage
              page={outgoingPage}
              pageIndex={flip.from}
              textStyles={textStyles}
              author={author}
              fill={fill}
            />
          </div>
        )}
      </div>
    </div>
  );
}