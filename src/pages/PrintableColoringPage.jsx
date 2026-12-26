import React, { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { base44 } from "@/api/base44Client";
import PageShell from "@/components/layout/PageShell";
import PageLoader from "@/components/layout/PageLoader";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import ColoringCanvas from "@/components/coloring/ColoringCanvas";
import PdfPageBatch from "@/components/printables/PdfPageBatch";
import { loadColoringPages } from "@/lib/coloringPages";
import { renderColoringLineArt } from "@/lib/coloringLineArt";
import { printableColoringPath, supportsOnScreenColoring } from "@/lib/printableColoring";
import { fileForViewing } from "@/lib/protectedDownloads";
import { looksLikeRecordId } from "@/lib/addressSlugs";
import { pageRenderPixels, PAGE_BATCH_SIZE } from "@/lib/pdfPageBatch";

// Finger-color one page from an activity pack or colouring printable PDF.
export default function PrintableColoringPage() {
  const { slug, pageNumber: pageParam } = useParams();
  const pageNumber = Number(pageParam);
  const navigate = useNavigate();
  const { setting, loading: settingLoading } = useSiteSetting();
  const [printable, setPrintable] = useState(null);
  const [status, setStatus] = useState("loading");
  const [pdfUrl, setPdfUrl] = useState("");
  const [pages, setPages] = useState([]);
  const [lineArt, setLineArt] = useState("");
  const [artError, setArtError] = useState("");
  const [shownPage, setShownPage] = useState(pageNumber);

  useEffect(() => {
    let cancelled = false;
    setStatus("loading");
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

  useEffect(() => {
    if (!pdfUrl || (status !== "ready" && status !== "sample")) return undefined;
    let cancelled = false;
    setArtError("");
    setLineArt("");
    (async () => {
      try {
        const list = await loadColoringPages({ pdfUrl });
        if (cancelled) return;
        setPages(list);
        if (status === "sample" && !list.some((page) => page.pageNumber === pageNumber)) {
          setArtError("locked");
          return;
        }
        const wanted = list.some((page) => page.pageNumber === pageNumber)
          ? pageNumber
          : list[0]?.pageNumber || 1;
        setShownPage(wanted);
        if (wanted !== pageNumber) {
          navigate(printableColoringPath(printable.slug || printable.id, wanted), { replace: true });
        }
        const css = Math.min(window.innerWidth - 32, 1100);
        const art = await renderColoringLineArt(pdfUrl, wanted, pageRenderPixels(css, window.devicePixelRatio), 3);
        if (!cancelled) setLineArt(art.url);
      } catch {
        if (!cancelled) setArtError("This page could not be opened.");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [pdfUrl, status, pageNumber, printable, navigate]);

  if (settingLoading || status === "loading") return <PageLoader />;

  const detailPath = printable ? `/printables/${printable.slug || printable.id}` : "/activity-packs";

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
              Page {shownPage}. Color on the screen with your finger or mouse. The lines stay put.
            </p>

            <div className="mt-6">
              {artError === "locked" ? (
                <div className="rounded-2xl border border-border bg-card p-6">
                  <p className="font-semibold text-foreground">This page is locked.</p>
                  <p className="mt-2 text-sm text-muted-foreground">
                    Buy this pack, or join Reader or Family Plus to download.
                  </p>
                </div>
              ) : lineArt ? (
                <ColoringCanvas
                  lineArtUrl={lineArt}
                  title={`${printable.title}, page ${shownPage}`}
                  slug={printable.slug || printable.id}
                  pageNumber={shownPage}
                  pdfUrl={pdfUrl}
                />
              ) : (
                <p className="text-sm text-muted-foreground">{artError || "Opening the page…"}</p>
              )}
            </div>

            {pdfUrl && pages.length > 0 && (
              <div className="mt-6">
                <PdfPageBatch
                  url={pdfUrl}
                  title={printable.title}
                  selected={shownPage}
                  batchIndex={Math.floor((Math.max(1, shownPage) - 1) / PAGE_BATCH_SIZE)}
                  onSelect={(next) => {
                    if (next !== shownPage) navigate(printableColoringPath(printable.slug || printable.id, next));
                  }}
                />
              </div>
            )}
          </>
        )}
      </div>
    </PageShell>
  );
}