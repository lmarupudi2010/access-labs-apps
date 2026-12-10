import React, { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { base44 } from "@/api/base44Client";
import PageShell from "@/components/layout/PageShell";
import PageLoader from "@/components/layout/PageLoader";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import ColoringCanvas from "@/components/coloring/ColoringCanvas";
import { publicFileUrl } from "@/lib/coverUrl";
import { renderColoringLineArt } from "@/lib/coloringLineArt";
import { partsForBook } from "@/lib/drawMatch";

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

// The drawing PDF for this book. A collection uses its own parts. A pair book
// uses the complete-collection part that names the same books. The complete-book
// files stay off the free shelf; this page only reads the URL already on the part.
async function loadDrawParts(book) {
  const own = partsForBook(book, []);
  if (own.length) return own;
  const page = await base44.entities.Book.filter(
    { isPublished: true, title: { $regex: "Draw Every Animal" } },
    null,
    20
  ).catch(() => []);
  const host = rowsOf(page).find((row) => partsForBook(row, []).length);
  if (!host) return [];
  return partsForBook(book, partsForBook(host, []));
}

// Draw on the screen from a Draw Every Animal part PDF. One page at a time,
// with the same colouring canvas used for the other drawing books.
export default function DrawBookPage() {
  const { slug, part: partParam } = useParams();
  const { setting, loading: settingLoading } = useSiteSetting();
  const [book, setBook] = useState(null);
  const [parts, setParts] = useState([]);
  const [status, setStatus] = useState("loading");
  const [page, setPage] = useState(1);
  const [count, setCount] = useState(0);
  const [lineArt, setLineArt] = useState("");
  const [artError, setArtError] = useState("");

  const requested = Number(partParam);
  const partIndex = Number.isInteger(requested) && requested >= 1 ? requested - 1 : 0;
  const current = parts[Math.min(partIndex, Math.max(parts.length - 1, 0))] || null;
  const pdfUrl = current ? publicFileUrl(current.pdfUrl) : "";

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
      const list = await loadDrawParts(found);
      if (cancelled) return;
      setBook(found);
      setParts(list);
      setStatus(list.length ? "ready" : "nopdf");
    })();
    return () => {
      cancelled = true;
    };
  }, [slug]);

  useEffect(() => {
    setPage(1);
    setCount(0);
    setLineArt("");
  }, [pdfUrl]);

  useEffect(() => {
    if (!pdfUrl) return undefined;
    let cancelled = false;
    setLineArt("");
    setArtError("");
    renderColoringLineArt(pdfUrl, page, 1000)
      .then((art) => {
        if (cancelled) return;
        setLineArt(art.url);
        setCount(art.pageCount);
        if (art.pageNumber !== page) setPage(art.pageNumber);
      })
      .catch(() => {
        if (!cancelled) setArtError("This drawing page could not be opened.");
      });
    return () => {
      cancelled = true;
    };
  }, [pdfUrl, page]);

  if (settingLoading || status === "loading") return <PageLoader />;

  const title = book?.title || "Draw on screen";
  const shownPart = parts.length ? Math.min(partIndex, parts.length - 1) + 1 : 1;

  return (
    <PageShell
      setting={setting}
      seo={{
        title: `${title} — draw on screen`,
        description: `Draw in ${title} on the screen. Pick a page, pick a colour, and draw on the picture.`,
        path: partParam ? `/draw/${slug}/${partParam}` : `/draw/${slug}`,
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
              Draw on the screen. The lines stay put.
              {current?.books ? ` ${current.books}.` : ""}
            </p>

            {parts.length > 1 && (
              <div className="mt-4 flex flex-wrap gap-2" aria-label="Parts of this book">
                {parts.map((item, index) => (
                  <Link
                    key={item.pdfUrl}
                    to={`/draw/${book.slug || book.id}/${index + 1}`}
                    aria-current={index + 1 === shownPart ? "page" : undefined}
                    className={`inline-flex min-h-11 items-center rounded-xl border px-3 text-sm font-bold ${
                      index + 1 === shownPart
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border bg-card text-foreground"
                    }`}
                  >
                    {item.label || `Part ${index + 1}`}
                  </Link>
                ))}
              </div>
            )}

            {status === "nopdf" || !pdfUrl ? (
              <p className="mt-6 text-sm text-muted-foreground">This book has no drawing PDF yet.</p>
            ) : (
              <>
                <div className="mt-4 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setPage((value) => Math.max(1, value - 1))}
                    disabled={page <= 1}
                    className="rounded-xl border border-border bg-card px-3 py-2 text-sm font-semibold disabled:opacity-50"
                  >
                    Previous
                  </button>
                  <label className="text-sm text-muted-foreground">
                    Page{" "}
                    <input
                      type="number"
                      min={1}
                      max={count || undefined}
                      value={page}
                      onChange={(event) => {
                        const next = Number(event.target.value);
                        if (Number.isInteger(next) && next >= 1) setPage(count ? Math.min(count, next) : next);
                      }}
                      className="w-16 rounded-lg border border-border bg-card px-2 py-1 text-foreground"
                    />
                    {count ? ` of ${count}` : ""}
                  </label>
                  <button
                    type="button"
                    onClick={() => setPage((value) => (count ? Math.min(count, value + 1) : value + 1))}
                    disabled={count > 0 && page >= count}
                    className="rounded-xl border border-border bg-card px-3 py-2 text-sm font-semibold disabled:opacity-50"
                  >
                    Next
                  </button>
                </div>
                <div className="mt-4">
                  {lineArt ? (
                    <ColoringCanvas
                      key={`${pdfUrl}-${page}`}
                      lineArtUrl={lineArt}
                      title={`${book.title}, page ${page}`}
                      slug={book.slug || book.id}
                      pageNumber={page}
                      pdfUrl={pdfUrl}
                    />
                  ) : (
                    <p className="text-sm text-muted-foreground">{artError || "Opening the page…"}</p>
                  )}
                </div>
              </>
            )}
          </>
        )}
      </div>
    </PageShell>
  );
}
