import React, { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { base44 } from "@/api/base44Client";
import PageShell from "@/components/layout/PageShell";
import PageLoader from "@/components/layout/PageLoader";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import useColoringBookPdf from "@/hooks/useColoringBookPdf";
import useColoringPdf from "@/hooks/useColoringPdf";
import ColoringCanvas from "@/components/coloring/ColoringCanvas";
import ColoringPageChooser from "@/components/coloring/ColoringPageChooser";
import { loadColoringPages } from "@/lib/coloringPages";
import { coloringPagePath, parseColoringPageId } from "@/lib/coloringPageId";
import { listBatch, PAGE_BATCH_SIZE } from "@/lib/pdfPageBatch";
import { fetchBookFiles } from "@/lib/bookFiles";
import { isColoringAccessBook } from "../../base44/shared/coloringAccess.js";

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
// Coloring books are PDF-only: the canvas never opens a story Read to Myself file.
export default function ColoringCanvasPage() {
  const { pageId } = useParams();
  const navigate = useNavigate();
  const parsed = parseColoringPageId(pageId);
  const pageNumber = parsed?.pageNumber || 1;
  const { setting, loading: settingLoading } = useSiteSetting();
  const [book, setBook] = useState(null);
  const [status, setStatus] = useState(parsed ? "loading" : "missing");
  const { pdfUrl, loading: pdfLoading, isSample, source, refresh: refreshBookPdf } = useColoringBookPdf(book);
  const coloring = isColoringAccessBook(book);
  // A coloring book stays on its coloring PDF, whole or a sample of pages.
  // Activity books may still fall back to a Read to Myself PDF or page pictures
  // when they have no PDF of their own.
  const [readerPdf, setReaderPdf] = useState("");
  const [readerPdfLoading, setReaderPdfLoading] = useState(true);
  useEffect(() => {
    if (!book?.id) return undefined;
    if (coloring) {
      setReaderPdf("");
      setReaderPdfLoading(false);
      return undefined;
    }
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
  }, [book?.id, coloring]);

  const waiting = !book || pdfLoading || readerPdfLoading;
  const artPdf = pdfUrl || (coloring ? "" : readerPdf);
  const refresh = async () => {
    if (pdfUrl || coloring) return refreshBookPdf();
    const url = String((await fetchBookFiles(book?.id))?.files?.readToMyselfPdf || "").trim();
    if (url) setReaderPdf(url);
    return url;
  };
  const pdf = useColoringPdf({
    fileKey: pdfUrl ? `${source?.kind}:${source?.id}:${isSample ? "sample" : "book"}` : `reader:${book?.id}`,
    pdfUrl: waiting ? "" : artPdf,
    refresh,
    pageNumber,
  });

  // Books with page pictures and no PDF.
  const [pictures, setPictures] = useState([]);
  const [pictureArt, setPictureArt] = useState({ page: 0, url: "" });
  const [pictureError, setPictureError] = useState("");
  const [openKey, setOpenKey] = useState(0);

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
    if (waiting || artPdf) return undefined;
    let cancelled = false;
    let made = "";
    setPictureError("");
    (async () => {
      try {
        const list = pictures.length ? pictures : await loadColoringPages({ book });
        if (cancelled) return;
        if (list !== pictures) {
          setPictures(list);
          if (list.length) return;
        }
        if (!list.length || pageNumber < list[0].pageNumber) {
          if (!list.length) setPictureError("This coloring page has no picture to color yet.");
          return;
        }
        const match = list.find((page) => page.pageNumber === pageNumber && page.imageUrl);
        if (!match) {
          setPictureError("This coloring page has no picture to color yet.");
          return;
        }
        const response = await fetch(match.imageUrl);
        if (!response.ok) throw new Error("image");
        made = URL.createObjectURL(await response.blob());
        if (!cancelled) setPictureArt({ page: pageNumber, url: made });
      } catch {
        if (!cancelled) setPictureError("This coloring page could not be opened.");
      }
    })();
    return () => {
      cancelled = true;
      if (made) URL.revokeObjectURL(made);
    };
  }, [waiting, artPdf, book, pageNumber, pictures]);

  const numbers = artPdf ? pdf.pages : pictures.map((page) => page.pageNumber);
  const firstPicture = numbers[0] || 0;

  // A code or a link that lands on the cover opens the first picture instead.
  useEffect(() => {
    if (book && firstPicture && pageNumber < firstPicture) {
      navigate(coloringPagePath(book.id, firstPicture), { replace: true });
    }
  }, [book, firstPicture, pageNumber, navigate]);

  const goTo = (next, replace = false) => {
    setOpenKey((n) => n + 1);
    if (next && next !== pageNumber) navigate(coloringPagePath(book.id, next), { replace });
  };
  const turn = async (step) => {
    const next = artPdf
      ? await pdf.turn(step)
      : numbers[numbers.indexOf(pageNumber) + step];
    if (next) goTo(next, true);
  };

  if (settingLoading || status === "loading") return <PageLoader />;

  const listed = artPdf ? pdf.listed && !pdf.failed : numbers.length > 0;
  // A sample file lists only the free pages. Until that list is ready, a later
  // page must not open the canvas: the lock is decided from the list.
  const samplePagesPending = Boolean(isSample && artPdf && !pdf.listed && !pdf.failed);
  const beyond = listed && firstPicture && pageNumber > firstPicture && !numbers.includes(pageNumber);
  const artError = beyond && isSample
    ? "locked"
    : pdf.failed
      ? "This coloring page could not be opened."
      : beyond
        ? "This coloring page has no picture to color yet."
        : pictureError;
  const lineArt = artPdf ? pdf.lineArt : pictureArt.page === pageNumber ? pictureArt.url : "";
  const at = numbers.indexOf(pageNumber);

  const chooser = numbers.length > 1 && !pdf.failed && (
    <div className="mt-6">
      {artPdf ? (
        <ColoringPageChooser
          url={artPdf}
          title={book?.title}
          pages={numbers}
          selected={pageNumber}
          onSelect={(next) => goTo(next)}
          onFileError={refresh}
        />
      ) : (
        <PageLinks book={book} pages={pictures} current={pageNumber} />
      )}
    </div>
  );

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
            <p className="mt-1 text-sm text-muted-foreground">Page {pageNumber}. Pick any picture below to color it.</p>

            <div className="mt-6">
              {samplePagesPending ? (
                <PageLoader />
              ) : artError === "locked" ? (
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
              ) : artError ? (
                <div className="flex flex-wrap items-center gap-3">
                  <p className="text-sm text-muted-foreground">{artError}</p>
                  {pdf.failed && (
                    <button type="button" onClick={pdf.retry} className="min-h-11 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground">
                      Try again
                    </button>
                  )}
                </div>
              ) : (
                <ColoringCanvas
                  lineArtUrl={lineArt}
                  title={`${book.title}, page ${pageNumber}`}
                  slug={book.slug || book.id}
                  storeName={`${book.slug || book.id}${artPdf && isSample ? "-sample" : ""}`}
                  pageNumber={pageNumber}
                  pdfUrl={artPdf}
                  openKey={openKey}
                  onPrevious={at > 0 ? () => turn(-1) : undefined}
                  onNext={at >= 0 && at < numbers.length - 1 ? () => turn(1) : undefined}
                >
                  {chooser}
                </ColoringCanvas>
              )}
              {artError ? chooser : null}
            </div>
          </>
        )}
      </div>
    </PageShell>
  );
}
