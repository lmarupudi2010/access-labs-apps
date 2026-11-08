import React from "react";
import { X, Type, Eye, Gauge } from "lucide-react";
import { VOICES } from "@/lib/voices";
import { FONT_SIZES, LINE_SPACINGS, BACKGROUND_TINTS } from "@/lib/readerStyles";
import { SPEEDS as READER_SPEEDS } from "@/lib/readerSpeeds";

// The three paces come from the shared preset list, so the control shows the
// label each rate belongs to and can never invent a fourth value.
const SPEEDS = READER_SPEEDS;

// Refined slide-over settings panel for the reader, in the warm light theme.
// Receives current prefs and fires onChange for each setting change so the
// parent can persist + apply them. Voice and speed live here (not in the
// floating control bar); the browser-voice picker is included when the browser
// exposes Web Speech voices.
export default function ReaderSettingsPanel({
  open,
  onClose,
  prefs,
  onChange,
  browserVoices = [],
  selectedVoiceURI,
  onVoiceChange,
}) {
  if (!open) return null;
  const set = (key, value) => onChange({ ...prefs, [key]: value });

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="absolute inset-0 bg-black/30 backdrop-blur-sm" onClick={onClose} />
      <div className="relative w-full max-w-sm bg-[#FFFBF3] border-l border-[#E5E3DC] shadow-2xl overflow-y-auto">
        <div className="sticky top-0 bg-[#FFFBF3]/95 backdrop-blur border-b border-[#E5E3DC] px-6 py-5 flex items-center justify-between">
          <h2 className="reader-display text-lg font-medium text-[#1C2B2B] flex items-center gap-2">
            <Type className="w-4 h-4 text-[#A8842F]" strokeWidth={1.5} /> Settings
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
                className="w-full h-10 rounded-lg bg-white/60 border border-[#E5E3DC] text-[#1C2B2B] px-3 text-sm focus:outline-none focus:border-[#A8842F]/60"
              >
                {VOICES.map((v) => (
                  <option key={v.key} value={v.key} className="bg-[#FFFBF3]">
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
                  className="w-full h-10 rounded-lg bg-white/60 border border-[#E5E3DC] text-[#1C2B2B] px-3 text-sm focus:outline-none focus:border-[#A8842F]/60"
                >
                  {browserVoices.map((v) => (
                    <option key={v.voiceURI} value={v.voiceURI} className="bg-[#FFFBF3]">
                      {v.name}
                    </option>
                  ))}
                </select>
              </Field>
            )}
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
                        ? "border-[#A8842F] scale-105"
                        : "border-[#E5E3DC]"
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
      <h3 className="reader-meta text-[#A8842F] mb-4 flex items-center gap-1.5">
        <Icon className="w-3.5 h-3.5" strokeWidth={1.5} /> {title}
      </h3>
      <div className="space-y-4">{children}</div>
    </div>
  );
}

function Field({ label, children }) {
  return (
    <label className="block">
      <span className="block text-sm font-medium text-[#1C2B2B]/80 mb-2">{label}</span>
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
        <span className="block text-sm font-medium text-[#1C2B2B]">{label}</span>
        {description && <span className="block text-xs text-[#5C6B6A]">{description}</span>}
      </span>
      <span className={`relative w-11 h-6 rounded-full transition-colors ${checked ? "bg-[#A8842F]" : "bg-[#1C2B2B]/10"}`}>
        <span className={`absolute top-0.5 w-5 h-5 rounded-full bg-white shadow transition-all ${checked ? "left-5" : "left-0.5"}`} />
      </span>
    </button>
  );
}

function Segmented({ value, options, onChange }) {
  return (
    <div className="flex gap-1 p-1 rounded-lg bg-[#1C2B2B]/5">
      {options.map((o) => {
        const selected = value === o.key;
        return (
          <button
            key={o.key}
            type="button"
            onClick={() => onChange(o.key)}
            aria-pressed={selected}
            title={o.sub ? `${o.label} · ${o.sub}` : o.label}
            className={`flex-1 py-1.5 px-2 rounded-md text-sm font-medium transition-colors ${
              selected ? "bg-[#A8842F] text-white" : "text-[#1C2B2B]/70 hover:text-[#1C2B2B]"
            }`}
          >
            <span className="block leading-tight">{o.label}</span>
            {o.sub && (
              <span
                className={`block text-[10px] font-normal leading-tight ${
                  selected ? "text-white/85" : "text-[#1C2B2B]/55"
                }`}
              >
                {o.sub}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}