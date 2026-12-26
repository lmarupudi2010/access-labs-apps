import React from "react";
import GuideControls from "@/components/healthguide/GuideControls";
import GuideLanguageSwitch from "@/components/healthguide/GuideLanguageSwitch";

// The sticky bar: the book's name, the language switch, its controls, and the
// reading progress.
export default function GuideHeaderBar({
  sections,
  onJump,
  onRead,
  narration,
  onSize,
  progress,
  lang,
  onLang,
  showLanguage,
}) {
  return (
    <header className="guide-bar">
      <div className="guide-bar-inner">
        <p className="guide-bar-title">{lang === "te" ? "సంపూర్ణ ఆరోగ్య మరియు ఫిట్‌నెస్ గైడ్" : "Complete Health and Fitness Guide"}</p>
        {showLanguage && <GuideLanguageSwitch lang={lang} onChange={onLang} />}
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