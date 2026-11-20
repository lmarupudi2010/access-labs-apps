import React from "react";
import { Minus, Pause, Play, Plus, Square } from "lucide-react";

// The reader's controls: section jump, read-for-me, speed, text size.
export default function GuideControls({ sections, onJump, onRead, narration, onSize }) {
  const { playing, paused, rate, supported, stop, togglePause, setRate } = narration;

  return (
    <div className="guide-controls">
      <select
        className="guide-select"
        aria-label="Jump to a section"
        value=""
        onChange={(event) => {
          if (event.target.value !== "") onJump(Number(event.target.value));
        }}
      >
        <option value="">Jump to a section…</option>
        {sections.map((section) => (
          <option key={section.index} value={section.index}>
            {section.label}
          </option>
        ))}
      </select>

      {playing ? (
        <button type="button" className="guide-btn guide-btn-read" data-on="1" onClick={togglePause}>
          {paused ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
          {paused ? "Resume" : "Pause"}
        </button>
      ) : (
        <button
          type="button"
          className="guide-btn guide-btn-read"
          onClick={onRead}
          disabled={!supported}
          title={supported ? "Read this book aloud from where you are" : "This browser has no read-aloud voice"}
        >
          <Play className="w-4 h-4" /> Read to me
        </button>
      )}

      {playing && (
        <button type="button" className="guide-btn" onClick={stop} aria-label="Stop reading">
          <Square className="w-4 h-4" /> Stop
        </button>
      )}

      <select
        className="guide-select guide-select-sm"
        aria-label="Reading speed"
        value={rate}
        onChange={(event) => setRate(Number(event.target.value))}
      >
        <option value={0.8}>Slow</option>
        <option value={1}>Normal</option>
        <option value={1.35}>Fast</option>
      </select>

      <div className="guide-size">
        <button type="button" className="guide-btn" onClick={() => onSize(-1)} aria-label="Smaller text">
          <Minus className="w-4 h-4" />
        </button>
        <span className="guide-size-label" aria-hidden="true">
          A
        </span>
        <button type="button" className="guide-btn" onClick={() => onSize(1)} aria-label="Larger text">
          <Plus className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}