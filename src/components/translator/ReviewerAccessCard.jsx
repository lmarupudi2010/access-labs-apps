import React, { useEffect, useState } from "react";
import { UserPlus } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/use-toast";

const LANGUAGE_OPTIONS = [
  { code: "es", label: "Español" },
  { code: "hi", label: "हिन्दी" },
  { code: "te", label: "తెలుగు" },
  { code: "ta", label: "தமிழ்" },
];

// Admins hand out review access here: one email, the languages to check, done.
export default function ReviewerAccessCard() {
  const { toast } = useToast();
  const [rows, setRows] = useState([]);
  const [email, setEmail] = useState("");
  const [languages, setLanguages] = useState([]);
  const [busy, setBusy] = useState(false);

  const load = async () => {
    try {
      const res = await base44.functions.invoke("translationStudio", { action: "reviewers" });
      setRows(res.data.reviewers || []);
    } catch {
      setRows([]);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const toggle = (code) =>
    setLanguages((prev) => (prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code]));

  const grant = async () => {
    setBusy(true);
    try {
      await base44.functions.invoke("translationStudio", {
        action: "grantAccess",
        email,
        languages,
      });
      setEmail("");
      setLanguages([]);
      await load();
      toast({ title: "Review access granted" });
    } catch (err) {
      toast({
        title: "Could not grant access",
        description: err?.response?.data?.error || "Please try again.",
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rounded-2xl border border-border bg-card p-5">
      <h2 className="text-sm font-bold uppercase tracking-wide text-muted-foreground">Reviewers</h2>
      <p className="mt-2 text-sm text-muted-foreground">
        Give an existing account access to read and correct translations. Leave every language unticked to cover all
        of them.
      </p>
      <div className="mt-4 flex flex-col gap-3 sm:flex-row">
        <Input
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="reviewer@example.com"
          aria-label="Reviewer email"
        />
        <Button onClick={grant} disabled={busy || !email.trim()}>
          <UserPlus className="mr-1 h-4 w-4" /> Grant access
        </Button>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {LANGUAGE_OPTIONS.map((option) => {
          const active = languages.includes(option.code);
          return (
            <button
              key={option.code}
              type="button"
              onClick={() => toggle(option.code)}
              aria-pressed={active}
              className={`rounded-full border px-3 py-1 text-sm font-semibold transition-colors ${
                active
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border text-foreground/70 hover:text-foreground"
              }`}
            >
              {option.label}
            </button>
          );
        })}
      </div>

      {rows.length > 0 && (
        <ul className="mt-5 space-y-2 text-sm">
          {rows.map((row) => (
            <li key={row.id} className="flex items-center justify-between gap-3 border-t border-border pt-2">
              <span className="truncate text-foreground">{row.full_name || row.email}</span>
              <span className="shrink-0 text-xs text-muted-foreground">
                {row.translatorLanguages.length ? row.translatorLanguages.join(", ") : "All languages"}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}