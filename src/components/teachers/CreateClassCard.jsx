import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { Loader2, Users } from "lucide-react";

// Creates one class and shows the code the teacher writes on the board. The
// code is generated server-side (6 characters, no 0/O/1/I) and is unique.
export default function CreateClassCard({ onCreated }) {
  const [className, setClassName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    if (!className.trim()) {
      setError("Please give the class a name.");
      return;
    }
    setBusy(true);
    try {
      const res = await base44.functions.invoke("classroomTeacher", {
        action: "create",
        className: className.trim(),
      });
      setClassName("");
      await onCreated(res.data.classroom);
    } catch (err) {
      setError(err?.response?.data?.error || "We could not create the class. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="rounded-2xl border border-border bg-card p-5">
      <h2 className="font-heading text-lg font-bold text-foreground flex items-center gap-2">
        <Users className="w-4 h-4 text-primary" /> Create a class
      </h2>
      <form onSubmit={submit} className="mt-3 flex flex-col gap-2 sm:flex-row">
        <input
          value={className}
          onChange={(e) => setClassName(e.target.value)}
          placeholder="Class name, e.g. Year 3 Owls"
          maxLength={80}
          className="w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
        />
        <button
          type="submit"
          disabled={busy}
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-bold text-primary-foreground disabled:opacity-60"
        >
          {busy && <Loader2 className="w-4 h-4 animate-spin" />} Create
        </button>
      </form>
      {error && <p className="mt-2 text-sm font-semibold text-destructive">{error}</p>}
    </section>
  );
}