import React, { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, Download, Loader2, Save } from "lucide-react";
import { useAuth } from "@/lib/AuthContext";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import PageShell from "@/components/layout/PageShell";
import PageLoader from "@/components/layout/PageLoader";
import PrintableFillForm from "@/components/printables/PrintableFillForm";
import { useToast } from "@/components/ui/use-toast";
import { allFields, filledFieldCount } from "@/lib/printableFill";
import { loadFillableSource } from "@/lib/fillableSource";
import {
  exportFilledPdf,
  findSavedPrintable,
  saveUserPrintable,
} from "@/lib/userPrintables";

// Fill a sheet in the browser and keep the entries on the family's profile.
// Reachable only when signed in (the route is gated), so an account always
// exists to save against. Opened from a catalogue card — a digital product or
// a free printable — and reopened from My Printables on the dashboard.
export default function FillPrintable() {
  const { productId } = useParams();
  // Links carry the catalogue the sheet lives in, so only it is looked up.
  const sourceKind = new URLSearchParams(window.location.search).get("kind");
  const { setting, loading: settingLoading } = useSiteSetting();
  const { user } = useAuth();
  const { toast } = useToast();

  const [source, setSource] = useState(null);
  const [record, setRecord] = useState(null);
  const [entries, setEntries] = useState({});
  const [status, setStatus] = useState("loading");
  const [saving, setSaving] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!user?.id || !productId) return;
    let cancelled = false;
    (async () => {
      const found = await loadFillableSource(productId, sourceKind);
      if (cancelled) return;
      if (!found) {
        setStatus("notfound");
        return;
      }
      const existing = await findSavedPrintable(user.id, found.record.id);
      if (cancelled) return;
      setSource(found);
      setRecord(existing);
      setEntries(existing?.filled_data || {});
      setStatus("ready");
    })();
    return () => {
      cancelled = true;
    };
  }, [productId, sourceKind, user?.id]);

  // The sheet being filled, from either catalogue.
  const product = source?.record || null;
  const form = source?.form || null;

  const handleChange = (key, value) => setEntries((prev) => ({ ...prev, [key]: value }));

  const persist = async () => {
    const saved = await saveUserPrintable({
      userId: user.id,
      source: { id: product.id, title: product.title, kind: source.kind },
      entries,
      existing: record,
    });
    setRecord(saved);
    return saved;
  };

  const handleSave = async () => {
    setSaving(true);
    setError("");
    try {
      await persist();
      toast({
        title: "Saved to your printables",
        description: "Find it on your dashboard whenever you want to add more.",
      });
    } catch {
      setError("We couldn't save this just now. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const handleDownload = async () => {
    setExporting(true);
    setError("");
    try {
      const saved = await persist();
      const updated = await exportFilledPdf({ form, entries, record: saved });
      setRecord(updated);
      toast({ title: "Your filled PDF is ready", description: "It's downloading now." });
    } catch {
      setError("We couldn't build the PDF just now. Please try again.");
    } finally {
      setExporting(false);
    }
  };

  if (settingLoading || status === "loading") return <PageLoader />;

  const filled = form ? filledFieldCount(form, entries) : 0;
  const total = form ? allFields(form).length : 0;

  return (
    <PageShell setting={setting}>
      <div className="container-pad mx-auto max-w-3xl py-10">
        <Link
          to="/Catalog/Digital"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline"
        >
          <ArrowLeft className="w-4 h-4" /> Back to printables
        </Link>

        {status === "notfound" ? (
          <div className="mt-6 rounded-2xl border border-dashed border-border bg-muted/40 p-12 text-center">
            <h1 className="text-2xl font-extrabold text-foreground">
              This one can't be filled online
            </h1>
            <p className="mt-2 text-muted-foreground">
              It's a download-only sheet, or the link is out of date.
            </p>
            <Link
              to="/Catalog/Digital"
              className="mt-5 inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary text-primary-foreground font-semibold hover:bg-primary/90 transition-colors"
            >
              Browse printables
            </Link>
          </div>
        ) : (
          <>
            <header className="mt-6">
              <h1 className="font-display text-3xl md:text-4xl font-extrabold text-foreground leading-tight">
                Fill in: {product.title}
              </h1>
              <p className="mt-2 text-muted-foreground">
                {form.intro || "Type or tick your answers — they're saved to your profile."}
              </p>
              <p className="mt-3 text-sm text-muted-foreground">
                {filled} of {total} filled
                {record?.updated_date
                  ? ` · last saved ${new Date(record.updated_date).toLocaleDateString("en-US", {
                      month: "short",
                      day: "numeric",
                      year: "numeric",
                    })}`
                  : ""}
              </p>
            </header>

            <div className="mt-7 rounded-2xl bg-card border border-border soft-shadow p-5 md:p-7">
              <PrintableFillForm form={form} entries={entries} onChange={handleChange} />
            </div>

            {error && <p className="mt-4 text-sm text-destructive">{error}</p>}

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handleSave}
                disabled={saving || exporting}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-primary text-primary-foreground font-semibold hover:bg-primary/90 disabled:opacity-60 transition-colors"
              >
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                {saving ? "Saving…" : "Save to my printables"}
              </button>
              <button
                type="button"
                onClick={handleDownload}
                disabled={saving || exporting}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-coral text-coral-foreground font-semibold hover:bg-coral/90 disabled:opacity-60 transition-colors"
              >
                {exporting ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Download className="w-4 h-4" />
                )}
                {exporting ? "Building your PDF…" : "Download filled PDF"}
              </button>
            </div>
          </>
        )}
      </div>
    </PageShell>
  );
}