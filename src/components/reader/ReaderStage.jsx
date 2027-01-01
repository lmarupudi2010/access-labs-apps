import React from "react";
import SpreadPage from "@/components/reader/SpreadPage";

// One spread of the page-by-page reader: the incoming spread plus, while a
// turn is animating, the outgoing one cross-fading away above it. Every spread
// keeps the same model — picture left, page text right. The page number now
// sits on the page itself, so the old circle under the spread is gone.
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
    <div className={fill ? "rs-page-enter w-full min-h-full" : "rs-page-enter h-full w-full"}>
      <div
        className={fill ? "spread-stage min-h-full" : "spread-stage h-full grid-rows-[minmax(0,1fr)]"}
        onTouchStart={onTouchStart}
        onTouchEnd={onTouchEnd}
        onClick={onStageClick}
      >
        {/* Incoming spread — rendered first so karaoke queries always find the
            visible page's spans during a turn. */}
        <div
          key={`cur-${pageIndex}`}
          className={`spread-layer ${fill ? "" : "flex h-full items-center"} ${
            flip && flip.dir === "bwd" ? "flip-in" : ""
          }`}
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
            className={`spread-layer ${fill ? "" : "flex h-full items-center"} ${
              flip.dir === "fwd" ? "flip-out" : ""
            }`}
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