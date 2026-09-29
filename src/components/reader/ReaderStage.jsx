import React from "react";
import SpreadPage from "@/components/reader/SpreadPage";
import ReadToMeButton from "@/components/reader/ReadToMeButton";
import { getSceneTheme, pageThemeName } from "@/lib/readerThemes";

// One spread of the page-by-page reader: the incoming spread plus, while a
// turn is animating, the outgoing one rotating away above it. Pages without
// their own art render text-only (SpreadPage handles that).
export default function ReaderStage({
  page,
  pageIndex,
  outgoingPage,
  flip,
  media,
  theme,
  textStyles,
  activeSentence,
  activeWord,
  onWordClick,
  hasWordTimings,
  notice,
  isPlaying,
  isPaused,
  narrationLoading,
  onPlayPause,
  onTouchStart,
  onTouchEnd,
}) {
  return (
    <div className="rs-page-enter">
      <div className="spread-stage" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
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
            theme={theme}
            textStyles={textStyles}
            activeSentence={activeSentence}
            activeWord={activeWord}
            onWordClick={onWordClick}
            hasWordTimings={hasWordTimings}
            notice={notice}
          />
          <div className="mt-6 flex justify-center">
            <ReadToMeButton
              onClick={onPlayPause}
              isPlaying={isPlaying}
              isPaused={isPaused}
              loading={narrationLoading}
            />
          </div>
        </div>
        {/* Outgoing spread, rotating away above the incoming one. */}
        {outgoingPage && flip && (
          <div
            key={`out-${flip.from}`}
            className={`spread-layer ${flip.dir === "fwd" ? "flip-out" : ""}`}
            aria-hidden="true"
          >
            <SpreadPage
              page={outgoingPage}
              pageIndex={flip.from}
              theme={getSceneTheme(pageThemeName(outgoingPage))}
              textStyles={textStyles}
            />
          </div>
        )}
      </div>
      <div className="flex justify-center pt-8">
        <div
          className="flex items-center justify-center font-semibold"
          style={{
            width: "36px",
            height: "36px",
            border: `2px solid ${theme.border}`,
            borderRadius: "50%",
            fontSize: "14px",
            color: theme.accent,
            background: "rgba(255, 255, 255, 0.7)",
          }}
        >
          {pageIndex + 1}
        </div>
      </div>
    </div>
  );
}