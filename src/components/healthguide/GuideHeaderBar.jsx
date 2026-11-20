import React from "react";
import GuideControls from "@/components/healthguide/GuideControls";

// The sticky bar: the book's name, its controls, and the reading progress.
export default function GuideHeaderBar({ sections, onJump, onRead, narration, onSize, progress }) {
  return (
    <header className="guide-bar">
      <div className="guide-bar-inner">
        <p className="guide-bar-title">Complete Health and Fitness Guide</p>
        <GuideControls
          sections={sections}
          onJump={onJump}
          onRead={onRead}
          narration={narration}
          onSize={onSize}
        />
      </div>
      <div className="guide-progress-track" role="presentation">
        <div className="guide-progress-fill" style={{ width: `${progress}%` }} />
      </div>
    </header>
  );
}