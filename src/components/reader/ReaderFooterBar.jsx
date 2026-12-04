import React from "react";
import { Headphones, Settings, Sparkles } from "lucide-react";
import ReaderNarrationControls from "@/components/reader/ReaderNarrationControls";
import ReaderPlayButton from "@/components/reader/ReaderPlayButton";
import ReaderBookInfo from "@/components/reader/ReaderBookInfo";
import ReaderSpeedSwitch from "@/components/reader/ReaderSpeedSwitch";

// The floating glass control panel at the bottom of a picture book. It says
// which book is open (title, author, summary), offers the next or previous book
// of the series, and holds the narration controls: play with its gold progress
// ring, the three paces, and the secondary controls, plus the companion and
// settings entry points. It fades away with the rest of the chrome and comes
// back on a mouse move or a tap.
export default function ReaderFooterBar({
  book,
  prevBook,
  nextBook,
  progressPct,
  onOpenSettings,
  onOpenCompanion,
  onOpenAudioMode,
  showNarrationControls,
  narration,
  chromeVisible,
}) {
  return (
    <footer
      className={`reader-chrome fixed bottom-0 inset-x-0 z-30 flex justify-center px-3 pb-4 md:pb-6 ${
        chromeVisible ? "" : "reader-chrome-hidden"
      }`}
    >
      <div className="reader-floatbar w-full max-w-2xl rounded-2xl px-3 py-2.5">
        <ReaderBookInfo book={book} prevBook={prevBook} nextBook={nextBook} />
        <div className="mt-2 flex flex-wrap items-center justify-center gap-1">
          <button
            type="button"
            onClick={onOpenCompanion}
            aria-label="Read-along companion"
            className="reader-ghost w-10 h-10 rounded-full inline-flex items-center justify-center"
          >
            <Sparkles className="w-5 h-5" strokeWidth={1.5} />
          </button>
          {showNarrationControls && <ReaderNarrationControls {...narration} />}
          {showNarrationControls && (
            <ReaderSpeedSwitch speed={narration.speed} onChange={narration.onSpeedChange} />
          )}
          {/* No play button in Read by Myself: that mode has no narration, and
              the header's mode switch is the one way to turn it on. */}
          {showNarrationControls && (
            <ReaderPlayButton
              onClick={narration.onPlayPause}
              isPlaying={narration.isPlaying}
              isPaused={narration.isPaused}
              loading={narration.narrationLoading}
              progressPct={progressPct}
            />
          )}
          <span className="w-px h-6 bg-[#1C2B2B]/15 mx-0.5" />
          {showNarrationControls && onOpenAudioMode && (
            <button
              type="button"
              onClick={onOpenAudioMode}
              aria-label="Audio mode — listen with the screen dimmed"
              className="reader-ghost w-10 h-10 rounded-full inline-flex items-center justify-center"
            >
              <Headphones className="w-5 h-5" strokeWidth={1.5} />
            </button>
          )}
          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="Reader settings"
            className="reader-ghost w-10 h-10 rounded-full inline-flex items-center justify-center"
          >
            <Settings className="w-5 h-5" strokeWidth={1.5} />
          </button>
        </div>
      </div>
    </footer>
  );
}