import React, { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { base44 } from "@/api/base44Client";
import PageShell from "@/components/layout/PageShell";
import PageLoader from "@/components/layout/PageLoader";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import useColoringPdf from "@/hooks/useColoringPdf";
import ColoringCanvas from "@/components/coloring/ColoringCanvas";
import ColoringPageChooser from "@/components/coloring/ColoringPageChooser";
import { printableColoringPath, supportsOnScreenColoring } from "@/lib/printableColoring";
import { fileForViewing } from "@/lib/protectedDownloads";
import { looksLikeRecordId } from "@/lib/addressSlugs";

// Finger-color one page from an activity pack or colouring printable PDF.
export default function PrintableColoringPage() {
  const { slug, pageNumber: pageParam } = useParams();
  const pageNumber = Number(pageParam);
  const navigate = useNavigate();
  const { setting, loading: settingLoading } = useSiteSetting();
  const [printable, setPrintable] = useState(null);
  const [status, setStatus] = useState("loading");
  const [pdfUrl, setPdfUrl] = useState("");
  const [openKey, setOpenKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setStatus("loading");
    setPdfUrl("");
    (async () => {
      let found = null;
      if (!looksLikeRecordId(slug)) {
        const rows = await base44.entities.Printable.filter({ slug }, null, 1).catch(() => []);
        found = rows?.[0] || null;
      }
      if (!found) found = await base44.entities.Printable.get(slug).catch(() => null);
      if (cancelled) return;
      if (!found || found.isPublished === false || !supportsOnScreenColoring(found)) {
        setStatus("missing");
        return;
      }
      setPrintable(found);
      const file = await fileForViewing("printable", found.id);
      if (cancelled) return;
      if (!file?.url) {
        setStatus("nofile");
        return;
      }
      setPdfUrl(file.url);
      setStatus(file.isSample ? "sample" : "ready");
    })();
    return () => {
      cancelled = true;
    };
  }, [slug]);

  const refresh = async () => {
    const file = printable ? await fileForViewing("printable", printable.id) : null;
    if (file?.url) setPdfUrl(file.url);
    return file?.url || "";
  };
  const pdf = useColoringPdf({ fileKey: `${printable?.id}:${status}`, pdfUrl, refresh, pageNumber });
  const { pages } = pdf;
  const first = pages[0] || 0;
  const address = printable?.slug || printable?.id || "";
  const locked = status === "sample" && pdf.listed && !pdf.failed && pageNumber > first && !pages.includes(pageNumber);

  // A page that is not in the list opens the first picture instead.
  useEffect(() => {
    if (first && !locked && !pages.includes(pageNumber)) {
      navigate(printableColoringPath(address, first), { replace: true });
    }
  }, [first, locked, pages, pageNumber, address, navigate]);

  const goTo = (next, replace = false) => {
    setOpenKey((n) => n + 1);
    if (next && next !== pageNumber) navigate(printableColoringPath(address, next), { replace });
  };
  const turn = async (step) => {
    const next = await pdf.turn(step);
    if (next) goTo(next, true);
  };

  if (settingLoading || status === "loading") return <PageLoader />;

  const detailPath = printable ? `/printables/${address}` : "/activity-packs";
  const at = pages.indexOf(pageNumber);
  const chooser = pages.length > 1 && !pdf.failed && (
    <div className="mt-6">
      <ColoringPageChooser
        url={pdfUrl}
        title={printable?.title}
        pages={pages}
        selected={pageNumber}
        onSelect={(next) => goTo(next)}
        onFileError={refresh}
      />
    </div>
  );

  return (
    <PageShell setting={setting} hideFooter>
      <div className="container-pad mx-auto max-w-pad py-8">
        <Link to={detailPath} className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary">
          <ArrowLeft className="h-4 w-4" /> {printable?.title || "Printable"}
        </Link>

        {status === "missing" ? (
          <div className="mt-8 rounded-2xl border border-dashed border-border bg-muted/40 p-12 text-center">
            <h1 className="text-2xl font-extrabold text-foreground">This sheet is not available to color online</h1>
          </div>
        ) : status === "nofile" ? (
          <div className="mt-8 rounded-2xl border border-dashed border-border bg-muted/40 p-12 text-center">
            <h1 className="text-2xl font-extrabold text-foreground">Sample pages are not ready yet</h1>
          </div>
        ) : (
          <>
            <h1 className="mt-4 font-display text-3xl font-extrabold text-foreground">{printable.title}</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Page {pageNumber}. Color on the screen with your finger or mouse. The lines stay put.
            </p>

            <div className="mt-6">
              {locked ? (
                <div className="rounded-2xl border border-border bg-card p-6">
                  <p className="font-semibold text-foreground">This page is locked.</p>
                  <p className="mt-2 text-sm text-muted-foreground">
                    Buy this pack, or join Reader or Family Plus to download.
                  </p>
                </div>
              ) : pdf.failed ? (
                <div className="flex flex-wrap items-center gap-3">
                  <p className="text-sm text-muted-foreground">This page could not be opened.</p>
                  <button type="button" onClick={pdf.retry} className="min-h-11 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground">
                    Try again
                  </button>
                </div>
              ) : (
                <ColoringCanvas
                  lineArtUrl={pdf.lineArt}
                  title={`${printable.title}, page ${pageNumber}`}
                  slug={address}
                  storeName={`${address}${status === "sample" ? "-sample" : ""}`}
                  pageNumber={pageNumber}
                  pdfUrl={pdfUrl}
                  openKey={openKey}
                  onPrevious={at > 0 ? () => turn(-1) : undefined}
                  onNext={at >= 0 && at < pages.length - 1 ? () => turn(1) : undefined}
                >
                  {chooser}
                </ColoringCanvas>
              )}
              {locked ? chooser : null}
            </div>
          </>
        )}
      </div>
    </PageShell>
  );
}
