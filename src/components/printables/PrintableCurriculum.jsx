import React, { useEffect, useState } from "react";
import { Download, GraduationCap, Loader2, RefreshCw } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { downloadPack } from "@/lib/printablePackPdf";

// The curriculum pack for one sheet: its grade band, the standards it practises,
// the support, core and challenge versions of the same task, and the answer key.
// The three versions are produced from this record by the printableCurriculum
// function, so they always match the sheet and its tags.
export default function PrintableCurriculum({ printable }) {
  const [pack, setPack] = useState(null);
  const [status, setStatus] = useState("loading");
  const [downloading, setDownloading] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!printable?.id) return undefined;
    let cancelled = false;
    setStatus("loading");
    setPack(null);
    base44.functions
      .invoke("printableCurriculum", { action: "pack", printableId: printable.id })
      .then((res) => {
        if (cancelled) return;
        const data = res?.data;
        if (!data || !data.versions) {
          setStatus("error");
          return;
        }
        setPack(data);
        setStatus("ready");
      })
      .catch(() => {
        if (!cancelled) setStatus("error");
      });
    return () => {
      cancelled = true;
    };
  }, [printable?.id, reloadKey]);

  if (status === "loading") {
    return (
      <section className="mt-10 rounded-2xl border border-border bg-card p-6 md:p-8">
        <div className="flex items-center gap-2 text-muted-foreground">
          <Loader2 className="h-5 w-5 animate-spin" />
          <span className="text-sm font-semibold">Preparing the curriculum pack…</span>
        </div>
      </section>
    );
  }

  if (status === "error" || !pack) {
    return (
      <section className="mt-10 rounded-2xl border border-border bg-card p-6 md:p-8">
        <h2 className="inline-flex items-center gap-2 font-display text-xl font-extrabold text-foreground">
          <GraduationCap className="h-5 w-5 text-primary" /> Curriculum pack
        </h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The curriculum pack could not be prepared just now.
        </p>
        <button
          type="button"
          onClick={() => setReloadKey((key) => key + 1)}
          className="mt-3 inline-flex items-center gap-2 rounded-xl border border-border px-4 py-2 text-sm font-bold text-foreground hover:border-primary"
        >
          <RefreshCw className="h-4 w-4" /> Try again
        </button>
      </section>
    );
  }

  const handleDownload = () => {
    setDownloading(true);
    try {
      downloadPack(pack);
    } finally {
      setDownloading(false);
    }
  };

  return (
    <section className="mt-10 rounded-2xl border border-border bg-card p-6 md:p-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="inline-flex items-center gap-2 font-display text-2xl font-extrabold text-foreground">
            <GraduationCap className="h-5 w-5 text-primary" /> Curriculum pack
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            One task, three levels of support, and the answers to mark it with.
          </p>
        </div>
        <button
          type="button"
          onClick={handleDownload}
          disabled={downloading}
          className="inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-3 font-semibold text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-60"
        >
          {downloading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
          Download pack
        </button>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        {pack.gradeBand && (
          <span className="rounded-full bg-accent/20 px-3 py-1 text-xs font-bold text-foreground">
            {pack.gradeBand}
          </span>
        )}
        {pack.skill?.label && (
          <span className="rounded-full border border-border bg-background px-3 py-1 text-xs font-bold text-primary">
            {pack.skill.label}
          </span>
        )}
        {(pack.standards || []).map((standard) => (
          <span
            key={standard.id}
            title={standard.description}
            className="rounded-lg bg-secondary px-2.5 py-1 text-xs font-bold text-secondary-foreground"
          >
            {standard.code}
            <span className="ml-1.5 font-medium text-muted-foreground">{standard.grade}</span>
          </span>
        ))}
      </div>

      <div className="mt-6 grid gap-4 md:grid-cols-3">
        {pack.versions.map((version) => (
          <div key={version.key} className="flex flex-col rounded-2xl border border-border bg-background p-5">
            <p className="text-xs font-bold uppercase tracking-wide text-accent">{version.label}</p>
            <p className="mt-2 text-sm font-semibold text-foreground">{version.summary}</p>
            <p className="mt-1 text-xs text-muted-foreground">{version.purpose}</p>
            <ol className="mt-3 space-y-1.5 text-sm text-foreground/90">
              {version.steps.map((step, index) => (
                <li key={index} className="flex gap-2">
                  <span className="font-bold text-primary">{index + 1}.</span>
                  <span>{step}</span>
                </li>
              ))}
            </ol>
          </div>
        ))}
      </div>

      <div className="mt-6 rounded-2xl border border-border bg-secondary/40 p-5">
        <h3 className="font-display text-lg font-extrabold text-foreground">{pack.answerKey.label}</h3>
        <p className="mt-1 text-sm text-muted-foreground">{pack.answerKey.note}</p>
        <ul className="mt-3 space-y-2 text-sm text-foreground/90">
          {pack.answerKey.items.map((item, index) => (
            <li key={index} className="flex gap-2">
              <span className="font-bold text-primary">{index + 1}.</span>
              <span>{item}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}