import React from "react";
import { X, Type, Eye, Gauge } from "lucide-react";
import { VOICES } from "@/lib/voices";
import { FONT_SIZES, LINE_SPACINGS, BACKGROUND_TINTS } from "@/lib/readerStyles";
import { LANGUAGE_NAMES } from "@/lib/languages";

const SPEEDS = [
  { key: "slow", label: "Slow" },
  { key: "normal", label: "Normal" },
  { key: "fast", label: "Fast" },
];

// Refined slide-over settings panel for the reader, in the dark premium theme.
// Receives current prefs and fires onChange for each setting change so the
// parent can persist + apply them. Voice and speed live here (not in the
// floating control bar); the browser-voice picker is included when the browser
// exposes Web Speech voices.
export default function ReaderSettingsPanel({
  open,
  onClose,
  prefs,
  onChange,
  availableLanguages,
  browserVoices = [],
  selectedVoiceURI,
  onVoiceChange,
}) {
  if (!open) return null;
  const set = (key, value) => onChange({ ...prefs, [key]: value });

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose} />
      <div className="relative w-full max-w-sm bg-[#1C1A17] border-l border-[#C9A24B]/20 shadow-2xl overflow-y-auto">
        <div className="sticky top-0 bg-[#1C1A17]/95 backdrop-blur border-b border-[#C9A24B]/15 px-6 py-5 flex items-center justify-between">
          <h2 className="reader-display text-lg font-medium text-[#F7F2E9] flex items-center gap-2">
            <Type className="w-4 h-4 text-[#C9A24B]" strokeWidth={1.5} /> Settings
          </h2>
          <button
            onClick={onClose}
            aria-label="Close settings"
            className="reader-ghost w-9 h-9 rounded-full inline-flex items-center justify-center"
          >
            <X className="w-4 h-4" strokeWidth={1.5} />
          </button>
        </div>

        <div className="p-6 space-y-8">
          {/* Narration */}
          <Section title="Narration" icon={Gauge}>
            <Field label="Narration voice">
              <select
                value={prefs.voiceName || "honey"}
                onChange={(e) => set("voiceName", e.target.value)}
                className="w-full h-10 rounded-lg bg-white/5 border border-[#C9A24B]/20 text-[#E9E4D8] px-3 text-sm focus:outline-none focus:border-[#C9A24B]/50"
              >
                {VOICES.map((v) => (
                  <option key={v.key} value={v.key} className="bg-[#1C1A17]">
                    {v.label}
                  </option>
                ))}
              </select>
            </Field>
            {browserVoices.length > 0 && (
              <Field label="Browser voice">
                <select
                  value={selectedVoiceURI || ""}
                  onChange={(e) => onVoiceChange && onVoiceChange(e.target.value)}
                  aria-label="Browser narration voice"
                  className="w-full h-10 rounded-lg bg-white/5 border border-[#C9A24B]/20 text-[#E9E4D8] px-3 text-sm focus:outline-none focus:border-[#C9A24B]/50"
                >
                  {browserVoices.map((v) => (
                    <option key={v.voiceURI} value={v.voiceURI} className="bg-[#1C1A17]">
                      {v.name}
                    </option>
                  ))}
                </select>
              </Field>
            )}
            <Field label="Narration language">
              <div className="max-h-52 overflow-y-auto rounded-lg border border-[#C9A24B]/20 bg-white/5 p-1">
                <button
                  onClick={() => set("language", "en")}
                  className={`w-full text-left px-3 py-2 rounded-md text-sm font-medium transition-colors ${
                    (prefs.language || "en") === "en"
                      ? "bg-[#C9A24B] text-[#141311]"
                      : "text-[#E9E4D8] hover:bg-white/5"
                  }`}
                >
                  English
                </button>
                {(availableLanguages || []).map((l) => (
                  <button
                    key={l.code}
                    onClick={() => set("language", l.code)}
                    className={`w-full text-left px-3 py-2 rounded-md text-sm font-medium transition-colors ${
                      prefs.language === l.code
                        ? "bg-[#C9A24B] text-[#141311]"
                        : "text-[#E9E4D8] hover:bg-white/5"
                    }`}
                  >
                    {l.nativeName}
                  </button>
                ))}
              </div>
              {(availableLanguages || []).length > 0 && (
                <p className="mt-1.5 text-xs text-[#E9E4D8]/40 italic">
                  AI pilot translation — replace with professional translation
                </p>
              )}
            </Field>
            <Field label="Playback speed">
              <Segmented
                value={prefs.speed || "normal"}
                options={SPEEDS}
                onChange={(v) => set("speed", v)}
              />
            </Field>
            <Field label={`Pitch (${(prefs.pitch ?? 1).toFixed(1)}×)`}>
              <input
                type="range"
                min={0.5}
                max={2}
                step={0.1}
                value={prefs.pitch ?? 1}
                onChange={(e) => set("pitch", Number(e.target.value))}
                className="w-full reader-volume"
              />
            </Field>
            <Toggle
              label="Auto-turn pages"
              checked={!!prefs.autoNext}
              onChange={(v) => set("autoNext", v)}
            />
          </Section>

          {/* Accessibility */}
          <Section title="Display & Accessibility" icon={Eye}>
            <Toggle
              label="Dyslexia-friendly text"
              description="Extra letter & word spacing"
              checked={!!prefs.dyslexiaFont}
              onChange={(v) => set("dyslexiaFont", v)}
            />
            <Field label="Text size">
              <Segmented
                value={prefs.fontSize || "medium"}
                options={Object.entries(FONT_SIZES).map(([key, v]) => ({ key, label: v.label }))}
                onChange={(v) => set("fontSize", v)}
              />
            </Field>
            <Field label="Line spacing">
              <Segmented
                value={prefs.lineSpacing || "normal"}
                options={Object.entries(LINE_SPACINGS).map(([key, v]) => ({ key, label: v.label }))}
                onChange={(v) => set("lineSpacing", v)}
              />
            </Field>
            <Field label="Background tint">
              <div className="flex flex-wrap gap-2">
                {Object.entries(BACKGROUND_TINTS).map(([key, v]) => (
                  <button
                    key={key}
                    onClick={() => set("backgroundTint", key)}
                    className={`w-9 h-9 rounded-lg border-2 transition-all ${
                      (prefs.backgroundTint || "none") === key
                        ? "border-[#C9A24B] scale-105"
                        : "border-[#C9A24B]/20"
                    }`}
                    style={v.color ? { backgroundColor: v.color } : { backgroundColor: "transparent" }}
                    title={v.label}
                    aria-label={v.label}
                  />
                ))}
              </div>
            </Field>
            <Toggle
              label="Reduced motion"
              description="Disable page-flip animations"
              checked={!!prefs.reducedMotion}
              onChange={(v) => set("reducedMotion", v)}
            />
          </Section>
        </div>
      </div>
    </div>
  );
}

function Section({ title, icon: Icon, children }) {
  return (
    <div>
      <h3 className="reader-meta text-[#C9A24B] mb-4 flex items-center gap-1.5">
        <Icon className="w-3.5 h-3.5" strokeWidth={1.5} /> {title}
      </h3>
      <div className="space-y-4">{children}</div>
    </div>
  );
}

function Field({ label, children }) {
  return (
    <label className="block">
      <span className="block text-sm font-medium text-[#E9E4D8]/80 mb-2">{label}</span>
      {children}
    </label>
  );
}

function Toggle({ label, description, checked, onChange }) {
  return (
    <button
      onClick={() => onChange(!checked)}
      className="w-full flex items-center justify-between text-left py-1"
    >
      <span>
        <span className="block text-sm font-medium text-[#E9E4D8]">{label}</span>
        {description && <span className="block text-xs text-[#E9E4D8]/40">{description}</span>}
      </span>
      <span className={`relative w-11 h-6 rounded-full transition-colors ${checked ? "bg-[#C9A24B]" : "bg-white/10"}`}>
        <span className={`absolute top-0.5 w-5 h-5 rounded-full bg-[#1C1A17] shadow transition-all ${checked ? "left-5" : "left-0.5"}`} />
      </span>
    </button>
  );
}

function Segmented({ value, options, onChange }) {
  return (
    <div className="flex gap-1 p-1 rounded-lg bg-white/5">
      {options.map((o) => (
        <button
          key={o.key}
          onClick={() => onChange(o.key)}
          className={`flex-1 py-1.5 px-2 rounded-md text-sm font-medium transition-colors ${
            value === o.key ? "bg-[#C9A24B] text-[#141311]" : "text-[#E9E4D8]/70 hover:text-[#E9E4D8]"
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}