import React from "react";

// English / తెలుగు: the same guide, shown one language at a time.
const LANGUAGES = [
  { code: "en", label: "English" },
  { code: "te", label: "తెలుగు" },
];

export default function GuideLanguageSwitch({ lang, onChange }) {
  return (
    <div className="guide-lang" role="group" aria-label="Guide language">
      {LANGUAGES.map((item) => (
        <button
          key={item.code}
          type="button"
          onClick={() => onChange(item.code)}
          aria-pressed={lang === item.code}
          className={`guide-btn guide-lang-btn${lang === item.code ? " guide-lang-on" : ""}`}
        >
          {item.label}
        </button>
      ))}
    </div>
  );
}