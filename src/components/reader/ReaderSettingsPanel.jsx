import React from "react";
import { X, Type, Eye, Gauge, Moon, Wind } from "lucide-react";
import { VOICES } from "@/lib/voices";
import { FONT_SIZES, LINE_SPACINGS, BACKGROUND_TINTS } from "@/lib/readerStyles";
import { LANGUAGE_NAMES } from "@/lib/languages";

const SPEEDS = [
  { key: "slow", label: "Slow" },
  { key: "normal", label: "Normal" },
  { key: "fast", label: "Fast" },
];

// Slide-over settings panel for the reader. Receives current prefs and fires
// onChange for each setting change so the parent can persist + apply them.
export default function ReaderSettingsPanel({ open, onClose, prefs, onChange, availableLanguages }) {
  if (!open) return null;
  const set = (key, value) => onChange({ ...prefs, [key]: value });

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="absolute inset-0 bg-foreground/30 backdrop-blur-sm" onClick={onClose} />
      <div className="relative w-full max-w-sm bg-card border-l border-border shadow-2xl overflow-y-auto animate-fade-up">
        <div className="sticky top-0 bg-card border-b border-border px-5 py-4 flex items-center justify-between">
          <h2 className="font-extrabold text-foreground flex items-center gap-2">
            <Type className="w-5 h-5 text-primary" /> Reader Settings
          </h2>
          <button onClick={onClose} aria-label="Close settings" className="p-2 rounded-lg hover:bg-muted">
            <X className="w-5 h-5 text-muted-foreground" />
          </button>
        </div>

        <div className="p-5 space-y-6">
          {/* Narration */}
          <Section title="Narration" icon={Gauge}>
            <Field label="Voice">
              <select
                value={prefs.voiceName || "honey"}
                onChange={(e) => set("voiceName", e.target.value)}
                className="w-full h-10 rounded-lg border border-border bg-background px-3 text-sm"
              >
                {VOICES.map((v) => (
                  <option key={v.key} value={v.key}>{v.label}</option>
                ))}
              </select>
            </Field>
            <Field label="Narration language">
              <div className="max-h-52 overflow-y-auto rounded-lg border border-border bg-background p-1">
                <button
                  onClick={() => set("language", "en")}
                  className={`w-full text-left px-3 py-2 rounded-md text-sm font-semibold transition-colors ${
                    (prefs.language || "en") === "en" ? "bg-primary text-primary-foreground" : "hover:bg-muted"
                  }`}
                >
                  English
                </button>
                {(availableLanguages || []).map((l) => (
                  <button
                    key={l.code}
                    onClick={() => set("language", l.code)}
                    className={`w-full text-left px-3 py-2 rounded-md text-sm font-semibold transition-colors ${
                      prefs.language === l.code ? "bg-primary text-primary-foreground" : "hover:bg-muted"
                    }`}
                  >
                    {l.nativeName}
                  </button>
                ))}
              </div>
              {(availableLanguages || []).length > 0 && (
                <p className="mt-1.5 text-xs text-muted-foreground italic">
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
                className="w-full accent-primary"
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
                      (prefs.backgroundTint || "none") === key ? "border-primary scale-105" : "border-border"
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
      <h3 className="flex items-center gap-1.5 text-sm font-bold text-muted-foreground uppercase tracking-wide mb-3">
        <Icon className="w-4 h-4" /> {title}
      </h3>
      <div className="space-y-3">{children}</div>
    </div>
  );
}

function Field({ label, children }) {
  return (
    <label className="block">
      <span className="block text-sm font-semibold text-foreground mb-1.5">{label}</span>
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
        <span className="block text-sm font-semibold text-foreground">{label}</span>
        {description && <span className="block text-xs text-muted-foreground">{description}</span>}
      </span>
      <span className={`relative w-11 h-6 rounded-full transition-colors ${checked ? "bg-primary" : "bg-muted"}`}>
        <span className={`absolute top-0.5 w-5 h-5 rounded-full bg-white shadow transition-all ${checked ? "left-5" : "left-0.5"}`} />
      </span>
    </button>
  );
}

function Segmented({ value, options, onChange }) {
  return (
    <div className="flex gap-1 p-1 rounded-lg bg-muted">
      {options.map((o) => (
        <button
          key={o.key}
          onClick={() => onChange(o.key)}
          className={`flex-1 py-1.5 px-2 rounded-md text-sm font-semibold transition-colors ${
            value === o.key ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}