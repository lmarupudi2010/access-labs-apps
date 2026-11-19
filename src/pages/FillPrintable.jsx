import React, { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, Download, Loader2, Printer, Save, ShieldCheck } from "lucide-react";
import { useAuth } from "@/lib/AuthContext";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import PageShell from "@/components/layout/PageShell";
import PageLoader from "@/components/layout/PageLoader";
import PrintableFillForm from "@/components/printables/PrintableFillForm";
import { useToast } from "@/components/ui/use-toast";
import { allFields, filledFieldCount } from "@/lib/printableFill";
import { loadFillableSource } from "@/lib/fillableSource";
import { downloadFilledPdfBlob } from "@/lib/filledPdf";
import { findSavedPrintable, saveUserPrintable } from "@/lib/userPrintables";

const ACTION =
  "inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl font-semibold transition-colors disabled:opacity-60";

// Fill a sheet in the browser. Anyone can open and fill one — no account needed —
// and everything typed stays on the device: the PDF and the print are built
// locally, never uploaded and never written to the database. Signing in only
// adds one thing, "Save to my printables", which keeps a copy on the family's
// profile so it can be reopened later.
// Opened from a catalogue card — a digital product or a free printable — and
// reopened from My Printables on the dashboard.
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
  const [error, setError] = useState("");

  // The sheet itself loads for everyone. A signed-in family's previously saved
  // entries are layered on top; a visitor simply starts with a blank sheet.
  useEffect(() => {
    if (!productId) return;
    let cancelled = false;
    (async () => {
      const found = await loadFillableSource(productId, sourceKind);
      if (cancelled) return;
      if (!found) {
        setStatus("notfound");
        return;
      }
      const existing = user?.id ? await findSavedPrintable(user.id, found.record.id) : null;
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

  const handleSave = async () => {
    if (!user?.id || !product) return;
    setSaving(true);
    setError("");
    try {
      const saved = await saveUserPrintable({
        userId: user.id,
        source: { id: product.id, title: product.title, kind: source.kind },
        entries,
        existing: record,
      });
      setRecord(saved);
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

  // Built on the device and handed straight to the browser — nothing is sent.
  const handleDownload = () => {
    setError("");
    try {
      downloadFilledPdfBlob(form, entries);
      toast({ title: "Your filled PDF is ready", description: "It's downloading now." });
    } catch {
      setError("We couldn't build the PDF in this browser. Please try again.");
    }
  };

  if (settingLoading || status === "loading") return <PageLoader />;

  const filled = form ? filledFieldCount(form, entries) : 0;
  const total = form ? allFields(form).length : 0;

  return (
    <PageShell
      setting={setting}
      seo={{
        title: "Fill in a printable online",
        description:
          "Open any printable in your browser, type your answers, then download the finished PDF or print it. Nothing you type leaves your device.",
      }}
    >
      <div className="fill-page container-pad mx-auto max-w-3xl py-10">
        <Link
          to="/catalog/digital"
          className="fill-no-print inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline"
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
              to="/catalog/digital"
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
                {form.intro || "Type or tick your answers — no account needed."}
              </p>
              <div className="mt-4 flex items-start gap-2.5 rounded-2xl border border-primary/20 bg-secondary/50 px-4 py-3">
                <ShieldCheck className="w-4 h-4 mt-0.5 shrink-0 text-primary" />
                <p className="text-sm font-semibold text-foreground">
                  What you type stays on your device.
                </p>
              </div>
              {user?.id && (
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
              )}
            </header>

            <div className="mt-7 rounded-2xl bg-card border border-border soft-shadow p-5 md:p-7">
              <PrintableFillForm form={form} entries={entries} onChange={handleChange} />
            </div>

            {error && <p className="mt-4 text-sm text-destructive">{error}</p>}

            <div className="fill-no-print mt-6 flex flex-wrap items-center gap-3">
              {user?.id ? (
                <button
                  type="button"
                  onClick={handleSave}
                  disabled={saving}
                  className={`${ACTION} bg-primary text-primary-foreground hover:bg-primary/90`}
                >
                  {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                  {saving ? "Saving…" : "Save to my printables"}
                </button>
              ) : (
                <Link
                  to={`/login?returnTo=/fill-printable/${productId}${
                    sourceKind ? `?kind=${sourceKind}` : ""
                  }`}
                  className={`${ACTION} bg-muted text-foreground hover:bg-muted/70`}
                >
                  <Save className="w-4 h-4" /> Sign in to save this
                </Link>
              )}
              <button
                type="button"
                onClick={handleDownload}
                className={`${ACTION} bg-coral text-coral-foreground hover:bg-coral/90`}
              >
                <Download className="w-4 h-4" /> Download filled PDF
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className={`${ACTION} bg-card border border-border text-foreground hover:border-primary/40`}
              >
                <Printer className="w-4 h-4" /> Print
              </button>
            </div>
          </>
        )}
      </div>
    </PageShell>
  );
}