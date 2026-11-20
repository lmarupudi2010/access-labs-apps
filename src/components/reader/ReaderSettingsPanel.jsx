import React from "react";
import { X, Type, Eye, Gauge, BookOpen } from "lucide-react";
import { VOICES } from "@/lib/voices";
import {
  FONT_SIZES,
  TYPEFACES,
  TEXT_SPACINGS,
  HIGHLIGHT_COLORS,
  HIGHLIGHT_STYLES,
  BACKGROUND_TINTS,
  PAGE_TURNS,
} from "@/lib/readerStyles";
import { SPEEDS as READER_SPEEDS } from "@/lib/readerSpeeds";

// The three paces come from the shared preset list, so the control shows the
// label each rate belongs to and can never invent a fourth value.
const SPEEDS = READER_SPEEDS;

// Refined slide-over settings panel for the reader, in the warm light theme.
// Receives current prefs and fires onChange for each setting change so the
// parent can persist + apply them. Every display control here is also saved
// against the child profile in view, so it follows that child to any device.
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

  const typeface = prefs.typeface || "default";
  const highlightStyle = prefs.highlightStyle || "word";
  // Telugu narration is recorded on the server in one studio voice, so the five
  // English/Spanish voices change nothing there: the row names that one voice
  // instead of offering choices that do nothing.
  const teluguVoice = String(prefs.language || "").toLowerCase().startsWith("te");

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="absolute inset-0 bg-black/30 backdrop-blur-sm" onClick={onClose} />
      <div
        className="relative w-full max-w-sm bg-[#FFFBF3] border-l border-[#E5E3DC] shadow-2xl overflow-y-auto"
        role="dialog"
        aria-label="Reading settings"
      >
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
            <Field
              label={teluguVoice ? "Telugu narration voice" : "Narration voice"}
              hint={
                teluguVoice
                  ? "Telugu is recorded in one studio voice. The five voices apply to the English and Spanish editions."
                  : null
              }
            >
              <select
                value={teluguVoice ? "telugu" : prefs.voiceName || "honey"}
                onChange={(e) => set("voiceName", e.target.value)}
                disabled={teluguVoice}
                aria-label={teluguVoice ? "Telugu narration voice" : "Narration voice"}
                className="w-full h-10 rounded-lg bg-white/60 border border-[#E5E3DC] text-[#1C2B2B] px-3 text-sm focus:outline-none focus:border-[#A8842F]/60 disabled:opacity-60"
              >
                {teluguVoice ? (
                  <option value="telugu" className="bg-[#FFFBF3]">
                    Telugu (studio voice)
                  </option>
                ) : (
                  VOICES.map((v) => (
                    <option key={v.key} value={v.key} className="bg-[#FFFBF3]">
                      {v.label}
                    </option>
                  ))
                )}
              </select>
            </Field>
            {/* The voice row is always here, in the same place in every
                edition. A language this device has no voice for (Telugu, say)
                keeps the row and says so, instead of dropping a control the
                other editions show. */}
            <Field label="Browser voice">
              <select
                value={selectedVoiceURI || ""}
                onChange={(e) => onVoiceChange && onVoiceChange(e.target.value)}
                disabled={browserVoices.length === 0}
                aria-label="Browser narration voice"
                className="w-full h-10 rounded-lg bg-white/60 border border-[#E5E3DC] text-[#1C2B2B] px-3 text-sm focus:outline-none focus:border-[#A8842F]/60 disabled:opacity-60"
              >
                {browserVoices.length === 0 ? (
                  <option value="">No voice for this language on this device</option>
                ) : (
                  browserVoices.map((v) => (
                    <option key={v.voiceURI} value={v.voiceURI} className="bg-[#FFFBF3]">
                      {v.name}
                    </option>
                  ))
                )}
              </select>
            </Field>
            <Field label="Playback speed">
              <Segmented value={prefs.speed || "normal"} options={SPEEDS} onChange={(v) => set("speed", v)} />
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
                aria-label="Narration pitch"
              />
            </Field>
          </Section>

          {/* Reading text */}
          <Section title="Reading text" icon={Eye}>
            <Field label="Typeface" hint="Lexend is an open-licence font made to be easier to read for dyslexic readers.">
              <Segmented
                value={typeface}
                options={Object.entries(TYPEFACES).map(([key, v]) => ({ key, label: v.label, sub: v.sub }))}
                onChange={(v) => set("typeface", v)}
              />
            </Field>
            {typeface !== "xlarge" && (
              <Field label="Text size">
                <Segmented
                  value={prefs.fontSize || "medium"}
                  options={Object.entries(FONT_SIZES).map(([key, v]) => ({ key, label: v.label }))}
                  onChange={(v) => set("fontSize", v)}
                />
              </Field>
            )}
            <Field label="Text spacing">
              <Segmented
                value={prefs.textSpacing || "normal"}
                options={Object.entries(TEXT_SPACINGS).map(([key, v]) => ({ key, label: v.label }))}
                onChange={(v) => set("textSpacing", v)}
              />
            </Field>
            <Field label="Background tint">
              <Swatches value={prefs.backgroundTint || "none"} options={BACKGROUND_TINTS} onChange={(v) => set("backgroundTint", v)} />
            </Field>
            <Field label="Highlight while reading">
              <Segmented
                value={highlightStyle}
                options={Object.entries(HIGHLIGHT_STYLES).map(([key, v]) => ({ key, label: v.label }))}
                onChange={(v) => set("highlightStyle", v)}
              />
            </Field>
            {highlightStyle !== "off" && (
              <Field label="Highlight colour">
                <Swatches
                  value={prefs.highlightColor || "gold"}
                  options={HIGHLIGHT_COLORS}
                  onChange={(v) => set("highlightColor", v)}
                  round
                />
              </Field>
            )}
            <Toggle
              label="Reduced motion"
              description="No page-turn animation. Your device's setting is respected too."
              checked={!!prefs.reducedMotion}
              onChange={(v) => set("reducedMotion", v)}
            />
          </Section>

          {/* Page turning */}
          <Section title="Page turning" icon={BookOpen}>
            <Field label="Turn pages with">
              <Segmented
                value={prefs.pageTurn || "swipe"}
                options={Object.entries(PAGE_TURNS).map(([key, v]) => ({ key, label: v.label }))}
                onChange={(v) => set("pageTurn", v)}
              />
            </Field>
            <Toggle
              label="Auto-turn after narration"
              description="The next page opens when the narration finishes — and, in Read by Myself, when it would have finished"
              checked={!!prefs.autoNext}
              onChange={(v) => set("autoNext", v)}
            />
            <p className="text-xs text-[#5C6B6A] leading-relaxed">
              Keyboard always works: arrow keys turn the page, Space plays or pauses, and Tab
              moves through the controls.
            </p>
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

function Field({ label, hint, children }) {
  return (
    <div>
      <span className="block text-sm font-medium text-[#1C2B2B]/80 mb-2">{label}</span>
      {children}
      {hint && <span className="block mt-2 text-xs text-[#5C6B6A] leading-relaxed">{hint}</span>}
    </div>
  );
}

function Toggle({ label, description, checked, onChange }) {
  return (
    <button
      onClick={() => onChange(!checked)}
      aria-pressed={checked}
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

// Colour options shown as their real swatch, with the chosen one ringed and a
// tick, so the choice never depends on colour alone.
function Swatches({ value, options, onChange, round = false }) {
  return (
    <div className="flex flex-wrap gap-2">
      {Object.entries(options).map(([key, v]) => {
        const selected = value === key;
        const color = v.swatch || v.color;
        return (
          <button
            key={key}
            type="button"
            onClick={() => onChange(key)}
            aria-pressed={selected}
            className={`w-9 h-9 border-2 transition-all flex items-center justify-center text-xs font-bold ${
              round ? "rounded-full" : "rounded-lg"
            } ${selected ? "border-[#A8842F] scale-105" : "border-[#E5E3DC]"}`}
            style={color ? { backgroundColor: color } : { backgroundColor: "transparent" }}
            title={v.label}
            aria-label={v.label}
          >
            {selected && (
              <span className={key === "blue" || key === "grey" || key === "cream" || key === "none" ? "text-[#1C2B2B]" : "text-white"}>
                ✓
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}