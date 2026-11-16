import React from "react";
import { Headphones, Settings, Sparkles } from "lucide-react";
import ReaderNarrationControls from "@/components/reader/ReaderNarrationControls";
import ReaderPlayButton from "@/components/reader/ReaderPlayButton";

// Minimal floating glass control bar centered at the bottom. Page navigation
// lives on the viewport edge chevrons (PageReader); this bar holds the primary
// narration toggle (with its gold progress ring) and the secondary narration
// controls, plus the companion and settings entry points. Voice and speed
// settings live in the slide-over panel, not here.
export default function ReaderFooterBar({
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
      className={`reader-chrome fixed bottom-0 inset-x-0 z-30 flex justify-center pb-5 md:pb-7 ${
        chromeVisible ? "" : "reader-chrome-hidden"
      }`}
    >
      <div className="reader-floatbar flex items-center gap-1.5 rounded-full px-2.5 py-2">
        <button
          type="button"
          onClick={onOpenCompanion}
          aria-label="Read-along companion"
          className="reader-ghost w-10 h-10 rounded-full inline-flex items-center justify-center"
        >
          <Sparkles className="w-5 h-5" strokeWidth={1.5} />
        </button>
        {showNarrationControls && <ReaderNarrationControls {...narration} />}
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
    </footer>
  );
}