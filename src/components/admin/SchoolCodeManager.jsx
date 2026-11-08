import React, { useCallback, useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { Copy, KeyRound, Loader2, Plus } from "lucide-react";

// Admin side of teacher verification: the school codes. A code belongs to one
// school; the school hands it to its teachers, who redeem it on their dashboard.
// Codes are read and written only through the admin-only function, so a teacher
// or visitor can never list them.
export default function SchoolCodeManager() {
  const [codes, setCodes] = useState([]);
  const [schoolName, setSchoolName] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");
  const [copied, setCopied] = useState("");

  const load = useCallback(async () => {
    const res = await base44.functions.invoke("schoolAccessCodes", { action: "list" });
    setCodes(res.data.codes || []);
  }, []);

  useEffect(() => {
    load().catch(() => setError("Could not load school codes."));
  }, [load]);

  const create = async (event) => {
    event.preventDefault();
    setError("");
    if (!schoolName.trim()) {
      setError("Please name the school.");
      return;
    }
    setBusy(true);
    try {
      await base44.functions.invoke("schoolAccessCodes", {
        action: "create",
        schoolName: schoolName.trim(),
        note: note.trim(),
      });
      setSchoolName("");
      setNote("");
      await load();
    } catch (err) {
      setError(err?.response?.data?.error || "Could not create that code.");
    } finally {
      setBusy(false);
    }
  };

  const toggle = async (row) => {
    setError("");
    setBusyId(row.id);
    try {
      await base44.functions.invoke("schoolAccessCodes", {
        action: "setActive",
        codeId: row.id,
        isActive: !row.isActive,
      });
      await load();
    } catch (err) {
      setError(err?.response?.data?.error || "Could not update that code.");
    } finally {
      setBusyId("");
    }
  };

  const copy = async (code) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(code);
      setTimeout(() => setCopied(""), 2000);
    } catch {
      setCopied("");
    }
  };

  return (
    <section className="mt-8 rounded-2xl border border-border bg-card p-5">
      <h2 className="font-heading text-lg font-bold text-foreground flex items-center gap-2">
        <KeyRound className="w-4 h-4 text-primary" /> School access codes
      </h2>
      <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
        Give each school one code. A teacher who redeems it becomes verified, which unlocks
        assigning books and Classroom Mode and starts their 30-day trial.
      </p>

      <form onSubmit={create} className="mt-4 flex flex-col gap-2 sm:flex-row">
        <input
          value={schoolName}
          onChange={(e) => setSchoolName(e.target.value)}
          placeholder="School or district name"
          maxLength={120}
          className="w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm outline-none focus:border-primary"
        />
        <input
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Note (optional)"
          maxLength={300}
          className="w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm outline-none focus:border-primary"
        />
        <button
          type="submit"
          disabled={busy}
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-bold text-primary-foreground disabled:opacity-60"
        >
          {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
          Create code
        </button>
      </form>

      {error && <p className="mt-3 text-sm font-semibold text-destructive">{error}</p>}

      {codes.length === 0 ? (
        <p className="mt-4 rounded-xl border border-dashed border-border p-4 text-sm text-muted-foreground">
          No school codes yet.
        </p>
      ) : (
        <div className="mt-4 overflow-x-auto rounded-xl border border-border">
          <table className="w-full min-w-[560px] text-sm">
            <thead className="bg-muted/50 text-left text-xs uppercase tracking-wide text-muted-foreground">
              <tr>
                <th className="px-4 py-3">Code</th>
                <th className="px-4 py-3">School</th>
                <th className="px-4 py-3">Teachers</th>
                <th className="px-4 py-3">State</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody>
              {codes.map((row) => (
                <tr key={row.id} className="border-t border-border">
                  <td className="px-4 py-3">
                    <button
                      type="button"
                      onClick={() => copy(row.code)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-secondary px-2 py-1 font-mono text-xs font-bold tracking-wider text-secondary-foreground hover:bg-muted"
                      title="Copy code"
                    >
                      {row.code}
                      <Copy className="w-3 h-3" />
                    </button>
                    {copied === row.code && (
                      <span className="ml-2 text-xs text-muted-foreground">Copied</span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <span className="block font-semibold text-foreground">{row.schoolName}</span>
                    {row.note && (
                      <span className="block text-xs text-muted-foreground">{row.note}</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-xs text-muted-foreground">
                    {row.redeemedCount > 0 ? row.redeemedCount : "—"}
                  </td>
                  <td className="px-4 py-3 text-xs font-bold">
                    {row.isActive ? (
                      <span className="text-emerald-700">Active</span>
                    ) : (
                      <span className="text-muted-foreground">Retired</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => toggle(row)}
                      disabled={busyId === row.id}
                      className="rounded-lg border border-border px-2.5 py-1.5 text-xs font-bold text-foreground/80 hover:bg-muted disabled:opacity-50"
                    >
                      {row.isActive ? "Retire" : "Re-open"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}