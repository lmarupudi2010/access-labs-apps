import React from "react";
import { Volume2 } from "lucide-react";
import { playSound } from "@/lib/phonicsSpeech";

// The one way to hear something in a phonics lesson: the lesson's recorded clip
// when it has one, the device's own voice otherwise. Every lesson type uses this
// button, so listening looks and behaves the same at every level.
const SIZES = {
  md: "min-h-[52px] px-5 text-base",
  lg: "min-h-[56px] px-7 text-lg",
};

const ICONS = {
  md: "w-5 h-5",
  lg: "w-6 h-6",
};

export default function SoundButton({
  say,
  audioUrl,
  label = "Hear it",
  size = "md",
  onPlay,
  className = "",
}) {
  return (
    <button
      type="button"
      onClick={() => (onPlay ? onPlay() : playSound({ audioUrl, say }))}
      className={`inline-flex items-center gap-2 rounded-2xl bg-accent text-accent-foreground font-bold hover:brightness-105 transition ${
        SIZES[size] || SIZES.md
      } ${className}`}
    >
      <Volume2 className={ICONS[size] || ICONS.md} aria-hidden="true" />
      {label}
    </button>
  );
}