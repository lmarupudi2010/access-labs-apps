import React, { useState } from "react";
import { Check, Loader2 } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useToast } from "@/components/ui/use-toast";
import { LEVELS, levelName, clampLevel } from "@/lib/readingLevels";

// One book in the reading-level table. The estimate is shown as it was saved;
// the admin can change the number and save it, which records the level as
// reviewed by a person rather than estimated from the text.
export default function ReadingLevelRow({ book, onSaved }) {
  const { toast } = useToast();
  const saved = clampLevel(book.reading_level);
  const [level, setLevel] = useState(saved ? String(saved) : "");
  const [saving, setSaving] = useState(false);

  const changed = String(saved || "") !== level;

  const save = async () => {
    const value = clampLevel(level);
    if (!value) return;
    setSaving(true);
    try {
      await base44.entities.Book.update(book.id, {
        reading_level: value,
        level_source: "reviewed",
      });
      toast({ title: "Level saved", description: `${book.title}: ${levelName(value)} (Level ${value}).` });
      onSaved?.();
    } catch (error) {
      toast({ title: "Could not save", description: error.message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const source = book.level_source || (saved ? "estimated" : "");
  const isReviewed = source === "reviewed";

  return (
    <tr className="border-t border-border align-middle">
      <td className="px-4 py-3">
        <div className="font-semibold text-foreground">{book.title}</div>
        <div className="text-xs text-muted-foreground">
          {[book.category, book.ageRange].filter(Boolean).join(" · ")}
        </div>
      </td>
      <td className="px-4 py-3 text-sm text-foreground/80 tabular-nums">
        {Number(book.word_count) > 0 ? Number(book.word_count).toLocaleString() : "—"}
      </td>
      <td className="px-4 py-3 text-sm text-foreground/80 tabular-nums">
        {Number(book.avg_sentence_length) > 0 ? Number(book.avg_sentence_length).toFixed(1) : "—"}
      </td>
      <td className="px-4 py-3 text-sm text-foreground/80 tabular-nums">
        {Number(book.unique_word_ratio) > 0 ? Number(book.unique_word_ratio).toFixed(2) : "—"}
      </td>
      <td className="px-4 py-3">
        <div className="flex items-center gap-2">
          <select
            value={level}
            onChange={(e) => setLevel(e.target.value)}
            aria-label={`Reading level for ${book.title}`}
            className="rounded-lg border border-border bg-card px-2 py-1.5 text-sm font-semibold text-foreground outline-none focus:border-primary"
          >
            <option value="">—</option>
            {LEVELS.map((n) => (
              <option key={n} value={n}>
                {n} · {levelName(n)}
              </option>
            ))}
          </select>
          {changed && (
            <button
              type="button"
              onClick={save}
              disabled={saving}
              className="inline-flex items-center gap-1 rounded-lg bg-primary px-2.5 py-1.5 text-xs font-bold text-primary-foreground hover:bg-primary/90 disabled:opacity-60"
            >
              {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
              Save
            </button>
          )}
        </div>
      </td>
      <td className="px-4 py-3">
        <span
          className={`inline-flex rounded-full px-2.5 py-1 text-[11px] font-bold ${
            isReviewed
              ? "bg-emerald-100 text-emerald-800"
              : saved
                ? "bg-amber-100 text-amber-800"
                : "bg-muted text-muted-foreground"
          }`}
        >
          {isReviewed ? "Reviewed" : saved ? "Estimated" : "No level"}
        </span>
      </td>
    </tr>
  );
}