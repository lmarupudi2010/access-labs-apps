import React, { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { base44 } from "@/api/base44Client";
import PageShell from "@/components/layout/PageShell";
import PageLoader from "@/components/layout/PageLoader";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import useColoringBookPdf from "@/hooks/useColoringBookPdf";
import ColoringCanvas from "@/components/coloring/ColoringCanvas";
import { loadColoringPages } from "@/lib/coloringPages";
import { renderColoringLineArt } from "@/lib/coloringLineArt";
import { coloringPagePath, parseColoringPageId } from "@/lib/coloringPageId";
import { readMyselfS3Url } from "@/lib/readMyselfS3";

// One coloring page from a library coloring book, opened at /coloring/{bookId}-{page}.
export default function ColoringCanvasPage() {
  const { pageId } = useParams();
  const parsed = parseColoringPageId(pageId);
  const { setting, loading: settingLoading } = useSiteSetting();
  const [book, setBook] = useState(null);
  const [status, setStatus] = useState(parsed ? "loading" : "missing");
  const { pdfUrl, loading: pdfLoading } = useColoringBookPdf(book);
  const artPdf = pdfUrl || (book ? readMyselfS3Url(book) : "");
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
    if (!book || pdfLoading) return undefined;
    let cancelled = false;
    setArtError("");
    setLineArt("");
    (async () => {
      try {
        const list = await loadColoringPages({ book, pdfUrl: artPdf });
        if (cancelled) return;
        setPages(list);
        const wanted = list.some((page) => page.pageNumber === parsed.pageNumber)
          ? parsed.pageNumber
          : list[0]?.pageNumber || parsed.pageNumber;
        setShownPage(wanted);
        if (artPdf) {
          const art = await renderColoringLineArt(artPdf, wanted);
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
  }, [book, artPdf, pdfLoading, parsed?.pageNumber]);

  if (settingLoading || status === "loading") return <PageLoader />;

  return (
    <PageShell setting={setting}>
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

            {pages.length > 1 && (
              <div className="mt-4 flex gap-2 overflow-x-auto pb-1" aria-label="Pages in this book">
                {pages.map((page) => (
                  <Link
                    key={page.pageNumber}
                    to={coloringPagePath(book.id, page.pageNumber)}
                    aria-current={page.pageNumber === parsed.pageNumber ? "page" : undefined}
                    className={`inline-flex h-11 min-w-11 items-center justify-center rounded-xl border px-3 text-sm font-bold ${
                      page.pageNumber === parsed.pageNumber
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border bg-card text-foreground"
                    }`}
                  >
                    {page.pageNumber}
                  </Link>
                ))}
              </div>
            )}

            <div className="mt-6">
              {lineArt ? (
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
          </>
        )}
      </div>
    </PageShell>
  );
}