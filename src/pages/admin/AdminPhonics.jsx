import React, { useEffect, useMemo, useState } from "react";
import { base44 } from "@/api/base44Client";
import { Check, Loader2, Sparkles, AlertTriangle } from "lucide-react";
import { useToast } from "@/components/ui/use-toast";
import { loadPhonicsData } from "@/lib/phonics";

// The admin half of Learn to Read: draft a decodable mini-book for a unit, see
// exactly which words break the rule, then save it as a draft or approve it.
// Nothing here reaches a child until it is approved.
export default function AdminPhonics() {
  const { toast } = useToast();
  const [data, setData] = useState(null);
  const [unitOrder, setUnitOrder] = useState(1);
  const [theme, setTheme] = useState("");
  const [title, setTitle] = useState("");
  const [pages, setPages] = useState([]);
  const [check, setCheck] = useState(null);
  const [busy, setBusy] = useState("");
  const [lessonId, setLessonId] = useState(null);
  const [status, setStatus] = useState("draft");

  const reload = async () => {
    const loaded = await loadPhonicsData();
    setData(loaded);
    const lesson = loaded.lessons.find((l) => l.unit_order === unitOrder && l.type === "read");
    setLessonId(lesson?.id || null);
    setStatus(lesson?.status || "draft");
    const content = lesson?.content || {};
    setTitle(content.title || "");
    setPages(((content.pages || []).map((p) => p.text)) || []);
  };

  useEffect(() => {
    reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [unitOrder]);

  const unit = useMemo(() => (data?.units || []).find((u) => Number(u.order) === unitOrder), [data, unitOrder]);

  const call = async (action, extra = {}) => {
    const res = await base44.functions.invoke("phonicsDecodable", { action, unitOrder, ...extra });
    return res?.data || {};
  };

  const generate = async () => {
    setBusy("generate");
    try {
      const result = await call("generate", { theme });
      setTitle(result.title || "");
      setPages(result.pages || []);
      setCheck({ violations: result.violations || [], words: result.words || [] });
      toast({
        title: result.violations?.length ? "Draft written — a few words need attention" : "Draft written",
        description: result.violations?.length
          ? `${result.violations.length} word(s) use sounds this unit has not taught.`
          : "Every word is decodable at this point in the strand.",
      });
    } catch {
      toast({ title: "Could not write a draft", description: "Try again in a moment.", variant: "destructive" });
    } finally {
      setBusy("");
    }
  };

  const checkNow = async () => {
    setBusy("check");
    try {
      const result = await call("check", { text: pages.join(" ") });
      setCheck(result);
    } finally {
      setBusy("");
    }
  };

  const save = async (approved) => {
    setBusy(approved ? "approve" : "save");
    try {
      const result = await call("save", { title, pages, approved });
      if (result.error) throw new Error(result.error);
      setStatus(result.approved ? "approved" : "draft");
      setCheck({ violations: result.violations || [], words: [] });
      toast({
        title: approved && result.approved ? "Approved and live" : "Saved as a draft",
        description:
          approved && !result.approved
            ? "It has words this unit has not taught, so it stayed a draft."
            : "Only approved books are shown to children.",
      });
    } catch {
      toast({ title: "Could not save", description: "Try again in a moment.", variant: "destructive" });
    } finally {
      setBusy("");
    }
  };

  if (!data) {
    return (
      <div>
        <div className="flex items-center gap-2 text-muted-foreground">
          <Loader2 className="w-4 h-4 animate-spin" /> Loading the strand…
        </div>
      </div>
    );
  }

  const violations = check?.violations || [];

  return (
    <div>
      <div className="max-w-4xl">
        <h1 className="text-2xl font-extrabold text-foreground">Learn to Read · mini-books</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          A mini-book may only use words built from the unit’s taught spellings plus its tricky
          words. Every word is checked before you can approve it.
        </p>

        <div className="mt-6 rounded-2xl border border-border bg-card p-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="text-sm font-semibold text-foreground">Unit</span>
              <select
                value={unitOrder}
                onChange={(e) => setUnitOrder(Number(e.target.value))}
                className="mt-1 w-full h-11 rounded-xl border border-input bg-background px-3 text-sm"
              >
                {data.units.map((u) => (
                  <option key={u.id} value={u.order}>
                    {u.order}. {u.title}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="text-sm font-semibold text-foreground">Story idea (optional)</span>
              <input
                value={theme}
                onChange={(e) => setTheme(e.target.value)}
                placeholder="a cat in the sun"
                className="mt-1 w-full h-11 rounded-xl border border-input bg-background px-3 text-sm"
              />
            </label>
          </div>

          {unit && (
            <p className="mt-3 text-xs text-muted-foreground">
              Taught so far: {(unit.graphemes || []).join(" ") || "—"}
              {(unit.tricky_words || []).length > 0 ? ` · tricky words: ${unit.tricky_words.join(", ")}` : ""}
            </p>
          )}

          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={generate}
              disabled={!!busy}
              className="inline-flex items-center gap-2 h-11 px-4 rounded-xl bg-primary text-primary-foreground font-semibold disabled:opacity-50"
            >
              {busy === "generate" ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
              Generate draft
            </button>
            <button
              type="button"
              onClick={checkNow}
              disabled={!!busy || pages.length === 0}
              className="inline-flex items-center gap-2 h-11 px-4 rounded-xl bg-muted font-semibold disabled:opacity-50"
            >
              {busy === "check" ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
              Check words
            </button>
          </div>
        </div>

        <div className="mt-6 rounded-2xl border border-border bg-card p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-extrabold text-foreground">
              Book {lessonId ? "" : "(no reading lesson for this unit)"}
            </h2>
            <span
              className={`text-xs font-bold uppercase tracking-wide ${
                status === "approved" ? "text-primary" : "text-muted-foreground"
              }`}
            >
              {status === "approved" ? "Approved · live" : "Draft · not visible to children"}
            </span>
          </div>

          <label className="mt-4 block">
            <span className="text-sm font-semibold text-foreground">Title</span>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="mt-1 w-full h-11 rounded-xl border border-input bg-background px-3 text-sm"
            />
          </label>

          <div className="mt-4 space-y-2">
            <span className="text-sm font-semibold text-foreground">
              Pages ({pages.length} · aim for 6–10)
            </span>
            {pages.length === 0 && (
              <p className="text-sm text-muted-foreground">
                No pages yet. Generate a draft, or paste a sentence per page below.
              </p>
            )}
            {pages.map((text, index) => (
              <div key={index} className="flex gap-2">
                <span className="w-6 pt-2 text-xs text-muted-foreground">{index + 1}</span>
                <input
                  value={text}
                  onChange={(e) => {
                    const next = [...pages];
                    next[index] = e.target.value;
                    setPages(next);
                  }}
                  className="flex-1 h-11 rounded-xl border border-input bg-background px-3 text-sm"
                />
                <button
                  type="button"
                  onClick={() => setPages(pages.filter((_, i) => i !== index))}
                  className="h-11 px-3 rounded-xl bg-muted text-sm font-semibold"
                >
                  Remove
                </button>
              </div>
            ))}
            <button
              type="button"
              onClick={() => setPages([...pages, ""])}
              className="text-sm font-semibold text-primary hover:underline"
            >
              + Add a page
            </button>
          </div>

          {check && (
            <div
              className={`mt-5 rounded-xl border p-4 ${
                violations.length ? "border-destructive/40 bg-destructive/5" : "border-primary/30 bg-primary/5"
              }`}
            >
              {violations.length ? (
                <>
                  <p className="inline-flex items-center gap-2 font-bold text-destructive">
                    <AlertTriangle className="w-4 h-4" /> {violations.length} word(s) break the rule
                  </p>
                  <ul className="mt-2 space-y-1 text-sm">
                    {violations.map((v) => (
                      <li key={v.word}>
                        <span className="font-bold text-foreground">“{v.word}”</span>{" "}
                        <span className="text-muted-foreground">
                          uses {v.untaught.join(", ")} — not taught yet.
                        </span>
                      </li>
                    ))}
                  </ul>
                </>
              ) : (
                <p className="inline-flex items-center gap-2 font-bold text-primary">
                  <Check className="w-4 h-4" /> Every word is decodable at this point in the strand.
                </p>
              )}
            </div>
          )}

          <div className="mt-5 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => save(false)}
              disabled={!!busy || !pages.length}
              className="inline-flex items-center gap-2 h-11 px-4 rounded-xl bg-muted font-semibold disabled:opacity-50"
            >
              {busy === "save" ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
              Save draft
            </button>
            <button
              type="button"
              onClick={() => save(true)}
              disabled={!!busy || !pages.length}
              className="inline-flex items-center gap-2 h-11 px-4 rounded-xl bg-primary text-primary-foreground font-semibold disabled:opacity-50"
            >
              {busy === "approve" ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
              Approve &amp; publish
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}