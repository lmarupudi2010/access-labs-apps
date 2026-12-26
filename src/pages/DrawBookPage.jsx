import React, { useEffect, useRef, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { base44 } from "@/api/base44Client";
import PageShell from "@/components/layout/PageShell";
import PageLoader from "@/components/layout/PageLoader";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import ColoringCanvas from "@/components/coloring/ColoringCanvas";
import PdfPageBatch from "@/components/printables/PdfPageBatch";
import { loadColoringPages } from "@/lib/coloringPages";
import { renderColoringLineArt } from "@/lib/coloringLineArt";
import { partChoiceLabel } from "@/lib/drawMatch";
import { sampleBlobUrl } from "@/lib/protectedDownloads";
import { pageRenderPixels, PAGE_BATCH_SIZE } from "@/lib/pdfPageBatch";

function rowsOf(value) {
  if (Array.isArray(value)) return value;
  return value?.items || [];
}

async function loadBook(slug) {
  const bySlug = await base44.entities.Book.filter({ slug }, null, 1).catch(() => []);
  const found = rowsOf(bySlug)[0] || null;
  if (found) return found;
  return base44.entities.Book.get(slug).catch(() => null);
}

async function loadDrawFile(book, part) {
  const res = await base44.functions.invoke("getDrawBookFile", {
    bookId: book.id,
    slug: book.slug,
    part,
  });
  return res?.data || {};
}

// Draw Every Animal (and any book with drawing PDF parts): pick a part, then
// finger-draw and color on a page with the shared touch canvas.
export default function DrawBookPage() {
  const { slug, part: partParam } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const { setting, loading: settingLoading } = useSiteSetting();
  const [book, setBook] = useState(null);
  const [parts, setParts] = useState([]);
  const [status, setStatus] = useState("loading");
  const [chosen, setChosen] = useState(null);
  const [pages, setPages] = useState([]);
  const [lineArt, setLineArt] = useState("");
  const [artError, setArtError] = useState("");
  const [pdfUrl, setPdfUrl] = useState("");
  const [sampleOnly, setSampleOnly] = useState(false);
  const [samplePages, setSamplePages] = useState(0);
  const pagesRef = useRef(null);

  const pageNumber = Number(searchParams.get("page")) || 0;
  const current = chosen == null ? null : parts[chosen] || null;
  const shownPage = pageNumber || pages[0]?.pageNumber || 1;
  const pageLocked = sampleOnly && shownPage > samplePages;

  useEffect(() => {
    let cancelled = false;
    setStatus("loading");
    (async () => {
      const found = await loadBook(slug);
      if (cancelled) return;
      if (!found || found.isPublished === false) {
        setStatus("missing");
        return;
      }
      const data = await loadDrawFile(found, Number(partParam) || 1).catch(() => ({}));
      if (cancelled) return;
      const list = Array.isArray(data.parts) ? data.parts : [];
      setBook(found);
      setParts(list);
      setStatus(list.length ? "ready" : "nopdf");
    })();
    return () => {
      cancelled = true;
    };
  }, [slug]);

  useEffect(() => {
    setChosen(null);
    setPages([]);
    setLineArt("");
  }, [slug]);

  useEffect(() => {
    if (!parts.length || !partParam) return;
    const index = Number(partParam) - 1;
    if (index >= 0 && index < parts.length) setChosen(index);
  }, [partParam, parts]);

  useEffect(() => {
    if (chosen == null) return;
    pagesRef.current?.scrollIntoView({ block: "start" });
  }, [chosen, pageNumber]);

  useEffect(() => {
    if (!book || chosen == null) return undefined;
    let cancelled = false;
    setPdfUrl("");
    (async () => {
      const data = await loadDrawFile(book, chosen + 1).catch(() => ({}));
      if (cancelled) return;
      const url = data.url || sampleBlobUrl(data.sample);
      setSampleOnly(!data.allowed);
      setSamplePages(Number(data.samplePages || data.sample?.pages) || 0);
      setPdfUrl(url || "");
      if (!url) setArtError("These pages could not be opened.");
    })();
    return () => {
      cancelled = true;
    };
  }, [book, chosen]);

  useEffect(() => {
    if (!pdfUrl) return undefined;
    let cancelled = false;
    setArtError("");
    setLineArt("");
    (async () => {
      try {
        const list = await loadColoringPages({ pdfUrl });
        if (cancelled) return;
        setPages(list);
        const wanted = list.some((page) => page.pageNumber === pageNumber)
          ? pageNumber
          : list[0]?.pageNumber || 1;
        // A locked page stays on its own address, so the lock can explain it.
        if (!pageNumber && wanted) {
          setSearchParams({ page: String(wanted) }, { replace: true });
        }
      } catch {
        if (!cancelled) setArtError("These pages could not be opened.");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [pdfUrl, pageNumber, setSearchParams]);

  useEffect(() => {
    if (!pdfUrl || !shownPage || pageLocked) return undefined;
    let cancelled = false;
    setArtError("");
    setLineArt("");
    (async () => {
      try {
        const css = Math.min(window.innerWidth - 32, 1100);
        const art = await renderColoringLineArt(pdfUrl, shownPage, pageRenderPixels(css, window.devicePixelRatio), 3);
        if (!cancelled) setLineArt(art.url);
      } catch {
        if (!cancelled) setArtError("This page could not be opened.");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [pdfUrl, shownPage, pageLocked]);

  const pickPart = (index) => {
    setChosen(index);
    setSearchParams({}, { replace: true });
  };

  if (settingLoading || status === "loading") return <PageLoader />;

  const title = book?.title || "Draw on screen";

  return (
    <PageShell
      setting={setting}
      hideFooter
      seo={{
        title: `${title} — draw on screen`,
        description: `Choose a part of ${title}. Draw and color its pages on the screen.`,
        path: `/draw/${slug}`,
      }}
    >
      <div className="container-pad mx-auto max-w-pad py-8">
        <Link
          to={book ? `/books/${book.slug || book.id}` : "/books"}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary"
        >
          <ArrowLeft className="h-4 w-4" /> {book ? book.title : "Library"}
        </Link>

        {status === "missing" || !book ? (
          <div className="mt-8 rounded-2xl border border-dashed border-border bg-muted/40 p-12 text-center">
            <h1 className="text-2xl font-extrabold text-foreground">Drawing book not found</h1>
          </div>
        ) : (
          <>
            <h1 className="mt-4 font-display text-3xl font-extrabold text-foreground">{book.title}</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Choose a part. Draw and color on the screen — the lines stay put.
            </p>

            {parts.length > 0 && (
              <div className="mt-6 grid gap-3 sm:grid-cols-3" role="group" aria-label="Parts of this book">
                {parts.map((item, index) => {
                  const selected = chosen === index;
                  const label = partChoiceLabel(index + 1, parts.length);
                  return (
                    <button
                      key={`${item.label}-${label}`}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => pickPart(index)}
                      className={`min-h-24 rounded-2xl border px-4 py-4 text-left ${
                        selected
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-border bg-card text-foreground"
                      }`}
                    >
                      <span className="block text-2xl font-extrabold">{label}</span>
                      {item.books ? (
                        <span className={`mt-1 block text-sm ${selected ? "text-primary-foreground/90" : "text-muted-foreground"}`}>
                          {item.books}
                        </span>
                      ) : null}
                    </button>
                  );
                })}
              </div>
            )}

            {status === "nopdf" ? (
              <p className="mt-6 text-sm text-muted-foreground">This book has no drawing PDF yet.</p>
            ) : chosen != null && pdfUrl ? (
              <div ref={pagesRef} className="mt-6">
                <p className="mb-3 text-sm text-muted-foreground">
                  Page {shownPage}
                  {current?.books ? ` · ${current.books}` : ""}
                </p>
                {pageLocked ? (
                  <div className="rounded-2xl border border-border bg-card p-6">
                    <p className="font-semibold text-foreground">This page is locked.</p>
                    <p className="mt-2 text-sm text-muted-foreground">
                      Buy this book, or join Reader or Family Plus to open it. Sample pages stay free.
                    </p>
                    <div className="mt-4 flex flex-wrap gap-3">
                      <Link to={`/books/${book.slug || book.id}`} className="font-semibold text-primary hover:underline">Buy this book</Link>
                      <Link to="/membership" className="font-semibold text-primary hover:underline">See membership plans</Link>
                      <Link to="/login" className="font-semibold text-primary hover:underline">Sign in</Link>
                    </div>
                  </div>
                ) : lineArt ? (
                  <ColoringCanvas
                    lineArtUrl={lineArt}
                    title={`${book.title}, page ${shownPage}`}
                    slug={book.slug || book.id}
                    pageNumber={shownPage}
                    pdfUrl={pdfUrl}
                  />
                ) : (
                  <p className="text-sm text-muted-foreground">{artError || "Opening the page…"}</p>
                )}
                <div className="mt-6">
                  <PdfPageBatch
                    key={pdfUrl}
                    url={pdfUrl}
                    title={`${book.title}, ${partChoiceLabel(chosen + 1, parts.length)}`}
                    selected={shownPage}
                    batchIndex={Math.floor((Math.max(1, shownPage) - 1) / PAGE_BATCH_SIZE)}
                    onSelect={(next) => {
                      if (next !== shownPage) setSearchParams({ page: String(next) });
                    }}
                  />
                </div>
              </div>
            ) : null}
          </>
        )}
      </div>
    </PageShell>
  );
}