import React, { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { base44 } from "@/api/base44Client";
import PageShell from "@/components/layout/PageShell";
import PageLoader from "@/components/layout/PageLoader";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import useColoringBookPdf from "@/hooks/useColoringBookPdf";
import ColoringCanvas from "@/components/coloring/ColoringCanvas";
import PdfPageBatch from "@/components/printables/PdfPageBatch";
import { loadColoringPages } from "@/lib/coloringPages";
import { renderColoringLineArt } from "@/lib/coloringLineArt";
import { coloringPagePath, parseColoringPageId } from "@/lib/coloringPageId";
import { listBatch, pageRenderPixels, PAGE_BATCH_SIZE } from "@/lib/pdfPageBatch";
import { fetchBookFiles } from "@/lib/bookFiles";

// Books that have pictures but no PDF still move ten pages at a time.
function PageLinks({ book, pages, current }) {
  const index = Math.max(0, pages.findIndex((page) => page.pageNumber === current));
  const batch = listBatch(pages, Math.floor(index / PAGE_BATCH_SIZE));
  const previous = batch.index > 0 ? pages[(batch.index - 1) * PAGE_BATCH_SIZE] : null;
  const next = pages[(batch.index + 1) * PAGE_BATCH_SIZE];
  return (
    <div className="mt-4 flex flex-wrap gap-2" aria-label="Pages in this book">
      {previous && (
        <Link
          to={coloringPagePath(book.id, previous.pageNumber)}
          className="inline-flex h-11 items-center rounded-xl border border-border bg-card px-3 text-sm font-bold text-foreground"
        >
          Previous pages
        </Link>
      )}
      {batch.items.map((page) => (
        <Link
          key={page.pageNumber}
          to={coloringPagePath(book.id, page.pageNumber)}
          aria-current={page.pageNumber === current ? "page" : undefined}
          className={`inline-flex h-11 min-w-11 items-center justify-center rounded-xl border px-3 text-sm font-bold ${
            page.pageNumber === current
              ? "border-primary bg-primary text-primary-foreground"
              : "border-border bg-card text-foreground"
          }`}
        >
          {page.pageNumber}
        </Link>
      ))}
      {next && (
        <Link
          to={coloringPagePath(book.id, next.pageNumber)}
          className="inline-flex h-11 items-center rounded-xl border border-border bg-card px-3 text-sm font-bold text-foreground"
        >
          Next pages
        </Link>
      )}
    </div>
  );
}

// One coloring page from a library coloring book, opened at /coloring/{bookId}-{page}.
export default function ColoringCanvasPage() {
  const { pageId } = useParams();
  const navigate = useNavigate();
  const parsed = parseColoringPageId(pageId);
  const { setting, loading: settingLoading } = useSiteSetting();
  const [book, setBook] = useState(null);
  const [status, setStatus] = useState(parsed ? "loading" : "missing");
  const { pdfUrl, loading: pdfLoading, isSample } = useColoringBookPdf(book);
  // A story's Read to Myself PDF, when this reader may open it (a free book, or
  // one their purchase or membership covers). Otherwise the page pictures are
  // used, as for any book without a PDF.
  const [readerPdf, setReaderPdf] = useState("");
  const [readerPdfLoading, setReaderPdfLoading] = useState(true);
  useEffect(() => {
    if (!book?.id) return undefined;
    let cancelled = false;
    setReaderPdfLoading(true);
    fetchBookFiles(book.id).then((data) => {
      if (cancelled) return;
      setReaderPdf(String(data?.files?.readToMyselfPdf || "").trim());
      setReaderPdfLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [book?.id]);
  const artPdf = pdfUrl || readerPdf;
  const [pages, setPages] = useState([]);
  const [lineArt, setLineArt] = useState("");
  const [artError, setArtError] = useState("");
  const [shownPage, setShownPage] = useState(parsed?.pageNumber || 1);

  useEffect(() => {
    if (!parsed) return undefined;
    let cancelled = false;
    setStatus("loading");
    base44.entities.Book.get(parsed.bookId)
      .then((found) => {
        if (cancelled) return;
        if (!found || found.isPublished === false) {
          setStatus("missing");
          return;
        }
        setBook(found);
        setStatus("ready");
      })
      .catch(() => {
        if (!cancelled) setStatus("missing");
      });
    return () => {
      cancelled = true;
    };
  }, [parsed?.bookId]);

  useEffect(() => {
    if (!book || pdfLoading || readerPdfLoading) return undefined;
    let cancelled = false;
    setArtError("");
    setLineArt("");
    (async () => {
      try {
        const list = await loadColoringPages({ book, pdfUrl: artPdf });
        if (cancelled) return;
        setPages(list);
        const firstPicture = list[0]?.pageNumber || 1;
        // A code or a link that lands on the cover opens the first picture instead.
        if (parsed.pageNumber < firstPicture && list.length) {
          navigate(coloringPagePath(book.id, firstPicture), { replace: true });
          return;
        }
        const allowed = !isSample || list.some((page) => page.pageNumber === parsed.pageNumber);
        if (!allowed) {
          setArtError("locked");
          return;
        }
        setShownPage(parsed.pageNumber);
        const wanted = parsed.pageNumber;
        if (artPdf) {
          const css = Math.min(window.innerWidth - 32, 1100);
          const art = await renderColoringLineArt(artPdf, wanted, pageRenderPixels(css, window.devicePixelRatio), 3);
          if (!cancelled) setLineArt(art.url);
          return;
        }
        const match = list.find((page) => page.pageNumber === wanted && page.imageUrl);
        if (!match?.imageUrl) {
          if (!cancelled) setArtError("This coloring page has no picture to color yet.");
          return;
        }
        const response = await fetch(match.imageUrl);
        if (!response.ok) throw new Error("image");
        const blob = await response.blob();
        if (!cancelled) setLineArt(URL.createObjectURL(blob));
      } catch {
        if (!cancelled) setArtError("This coloring page could not be opened.");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [book, artPdf, pdfLoading, readerPdfLoading, parsed?.pageNumber, isSample, navigate]);

  if (settingLoading || status === "loading") return <PageLoader />;

  return (
    <PageShell setting={setting} hideFooter>
      <div className="container-pad mx-auto max-w-pad py-8">
        <Link
          to={book ? `/books/${book.slug || book.id}` : "/books"}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary"
        >
          <ArrowLeft className="h-4 w-4" /> {book ? book.title : "Library"}
        </Link>

        {status === "missing" || !book ? (
          <div className="mt-8 rounded-2xl border border-dashed border-border bg-muted/40 p-12 text-center">
            <h1 className="text-2xl font-extrabold text-foreground">Coloring page not found</h1>
          </div>
        ) : (
          <>
            <h1 className="mt-4 font-display text-3xl font-extrabold text-foreground">
              {book.title}
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">Page {parsed.pageNumber}. Color on the screen. The lines stay put.</p>

            {pages.length > 1 && !artPdf && (
              <PageLinks book={book} pages={pages} current={parsed.pageNumber} />
            )}

            <div className="mt-6">
              {artError === "locked" ? (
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
                  pdfUrl={artPdf}
                />
              ) : (
                <p className="text-sm text-muted-foreground">{artError || "Opening the page…"}</p>
              )}
            </div>
            {artPdf && (
              <div className="mt-6">
                <PdfPageBatch
                  url={artPdf}
                  title={book.title}
                  selected={parsed.pageNumber}
                  batchIndex={Math.floor((Math.max(1, parsed.pageNumber) - 1) / PAGE_BATCH_SIZE)}
                  onSelect={(pageNumber) => {
                    if (pageNumber !== parsed.pageNumber) navigate(coloringPagePath(book.id, pageNumber));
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