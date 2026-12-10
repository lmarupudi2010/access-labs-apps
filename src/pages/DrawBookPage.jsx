import React, { useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { base44 } from "@/api/base44Client";
import PageShell from "@/components/layout/PageShell";
import PageLoader from "@/components/layout/PageLoader";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import PdfPageBatch from "@/components/printables/PdfPageBatch";
import { publicFileUrl } from "@/lib/coverUrl";
import { drawPartChoices, partChoiceLabel, partsForBook } from "@/lib/drawMatch";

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

// The drawing PDFs for this book. Nothing here opens a file. Pages load
// only after a part is chosen.
async function loadDrawParts(book) {
  const own = partsForBook(book, []);
  if (own.length) return drawPartChoices(book, []);
  const page = await base44.entities.Book.filter(
    { isPublished: true, title: { $regex: "Draw Every Animal" } },
    null,
    20
  ).catch(() => []);
  const host = rowsOf(page).find((row) => partsForBook(row, []).length);
  if (!host) return [];
  return drawPartChoices(book, partsForBook(host, []));
}

// A scanned code opens the parts first. Choosing one shows that part's pages
// on this screen. No save step and no download.
export default function DrawBookPage() {
  const { slug } = useParams();
  const { setting, loading: settingLoading } = useSiteSetting();
  const [book, setBook] = useState(null);
  const [parts, setParts] = useState([]);
  const [status, setStatus] = useState("loading");
  const [chosen, setChosen] = useState(null);
  const pagesRef = useRef(null);

  const current = chosen == null ? null : parts[chosen] || null;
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
    setChosen(null);
  }, [slug]);

  useEffect(() => {
    if (chosen == null) return;
    pagesRef.current?.scrollIntoView({ block: "start" });
  }, [chosen]);

  if (settingLoading || status === "loading") return <PageLoader />;

  const title = book?.title || "Draw on screen";

  return (
    <PageShell
      setting={setting}
      seo={{
        title: `${title} — draw on screen`,
        description: `Choose a part of ${title}. Its pages open on the screen.`,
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
              Choose a part. Its pages open on this screen.
            </p>

            {parts.length > 0 && (
              <div className="mt-6 grid gap-3 sm:grid-cols-3" role="group" aria-label="Parts of this book">
                {parts.map((item, index) => {
                  const selected = chosen === index;
                  const label = partChoiceLabel(index + 1, parts.length);
                  return (
                    <button
                      key={`${item.pdfUrl}-${label}`}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => setChosen(index)}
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
                <PdfPageBatch
                  key={pdfUrl}
                  url={pdfUrl}
                  title={`${book.title}, ${partChoiceLabel(chosen + 1, parts.length)}`}
                />
              </div>
            ) : null}
          </>
        )}
      </div>
    </PageShell>
  );
}
