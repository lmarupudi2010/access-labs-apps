import React, { useEffect, useRef, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { base44 } from "@/api/base44Client";
import PageShell from "@/components/layout/PageShell";
import PageLoader from "@/components/layout/PageLoader";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import ColoringCanvas from "@/components/coloring/ColoringCanvas";
import ColoringPageChooser from "@/components/coloring/ColoringPageChooser";
import useColoringPdf from "@/hooks/useColoringPdf";
import { partChoiceLabel } from "@/lib/drawMatch";
import { sampleBlobUrl } from "@/lib/protectedDownloads";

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
  const [noFile, setNoFile] = useState(false);
  const [openKey, setOpenKey] = useState(0);
  const [pdfUrl, setPdfUrl] = useState("");
  const [sampleOnly, setSampleOnly] = useState(false);
  const [samplePages, setSamplePages] = useState(0);
  const pagesRef = useRef(null);

  const pageNumber = Number(searchParams.get("page")) || 0;
  const current = chosen == null ? null : parts[chosen] || null;
  const refresh = async () => {
    const data = await loadDrawFile(book, chosen + 1).catch(() => ({}));
    const url = data.url || sampleBlobUrl(data.sample) || "";
    if (url) setPdfUrl(url);
    return url;
  };
  const pdf = useColoringPdf({
    fileKey: `${book?.id}:${chosen}:${sampleOnly ? "sample" : "book"}`,
    pdfUrl,
    refresh,
    pageNumber,
  });
  const { pages } = pdf;
  const firstPage = pages[0] || 0;
  const shownPage = pageNumber || firstPage || 1;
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
  }, [slug]);

  useEffect(() => {
    if (!parts.length || !partParam) return;
    const index = Number(partParam) - 1;
    if (index >= 0 && index < parts.length) setChosen(index);
  }, [partParam, parts]);

  useEffect(() => {
    if (chosen == null) return;
    pagesRef.current?.scrollIntoView({ block: "start" });
  }, [chosen]);

  useEffect(() => {
    if (!book || chosen == null) return undefined;
    let cancelled = false;
    setPdfUrl("");
    setNoFile(false);
    (async () => {
      const data = await loadDrawFile(book, chosen + 1).catch(() => ({}));
      if (cancelled) return;
      const url = data.url || sampleBlobUrl(data.sample);
      setSampleOnly(!data.allowed);
      setSamplePages(Number(data.samplePages || data.sample?.pages) || 0);
      setPdfUrl(url || "");
      if (!url) setNoFile(true);
    })();
    return () => {
      cancelled = true;
    };
  }, [book, chosen]);

  // A page with no picture opens the first one. A locked page stays on its own
  // address, so the lock can explain it.
  useEffect(() => {
    if (firstPage && !pageLocked && !pages.includes(pageNumber)) {
      setSearchParams({ page: String(firstPage) }, { replace: true });
    }
  }, [firstPage, pages, pageNumber, pageLocked, setSearchParams]);

  const goTo = (next, replace = false) => {
    setOpenKey((n) => n + 1);
    if (next && next !== pageNumber) setSearchParams({ page: String(next) }, { replace });
  };
  const turn = async (step) => {
    const next = await pdf.turn(step);
    if (next) goTo(next, true);
  };

  const pickPart = (index) => {
    setChosen(index);
    setSearchParams({}, { replace: true });
  };

  if (settingLoading || status === "loading") return <PageLoader />;

  const title = book?.title || "Draw on screen";
  const at = pages.indexOf(pageNumber);
  const chooser = pages.length > 1 && !pdf.failed && (
    <div className="mt-6">
      <ColoringPageChooser
        key={chosen}
        url={pdfUrl}
        title={`${title}, ${partChoiceLabel(chosen + 1, parts.length)}`}
        pages={pages}
        selected={shownPage}
        onSelect={(next) => goTo(next)}
        onFileError={refresh}
      />
    </div>
  );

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
                    title={`${book.title}, page ${shownPage}`}
                    slug={`${book.slug || book.id}-part-${chosen + 1}`}
                    pageNumber={shownPage}
                    pdfUrl={pdfUrl}
                    openKey={openKey}
                    onPrevious={at > 0 ? () => turn(-1) : undefined}
                    onNext={at >= 0 && at < pages.length - 1 ? () => turn(1) : undefined}
                  >
                    {chooser}
                  </ColoringCanvas>
                )}
                {pageLocked ? chooser : null}
              </div>
            ) : chosen != null ? (
              <p className="mt-6 text-sm text-muted-foreground">
                {noFile ? "These pages could not be opened." : "Opening the page…"}
              </p>
            ) : null}
          </>
        )}
      </div>
    </PageShell>
  );
}