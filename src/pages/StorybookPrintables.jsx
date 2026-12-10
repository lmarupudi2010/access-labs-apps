import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { BookOpen, ChevronRight, Download, FileText, Image as ImageIcon } from "lucide-react";
import PdfPageBatch from "@/components/printables/PdfPageBatch";
import { base44 } from "@/api/base44Client";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import PageShell from "@/components/layout/PageShell";
import PageLoader from "@/components/layout/PageLoader";
import LoadError from "@/components/shared/LoadError";
import RecordImage from "@/components/shared/RecordImage";
import { loadPublished } from "@/lib/categoryBrowse";
import { publicFileUrl } from "@/lib/coverUrl";
import { hasText } from "@/lib/homeUtils";
import { resolveImage } from "@/lib/recordImage";
import { isActivityPackPrintable, isStoryPrintable } from "@/lib/printTabs";
import { isPaidStoryBook, publicShelfFileUrl } from "@/lib/paidDownloads";
import PrintSectionTabs from "@/components/printables/PrintSectionTabs";
import StoryPdfActions from "@/components/printables/StoryPdfActions";

function fileUrl(value) {
  const text = String(value || "").trim();
  return text ? publicFileUrl(text) : "";
}

async function loadBooks(ids) {
  const books = new Map();
  const unique = [...new Set(ids.filter(Boolean))];
  for (let i = 0; i < unique.length; i += 40) {
    const chunk = unique.slice(i, i + 40);
    const page = await base44.entities.Book.filter({ id: { $in: chunk } }, { limit: chunk.length }).catch(() => []);
    const rows = Array.isArray(page) ? page : page?.items || [];
    for (const book of rows) {
      if (book?.id && book.isPublished !== false) books.set(book.id, book);
    }
  }
  return books;
}

const ACTION =
  "inline-flex min-h-11 items-center gap-1.5 rounded-full border border-border bg-background px-3 py-1.5 text-xs font-semibold text-primary hover:border-primary/40";

// Complete-book files taken off the free printables shelf. Each card shows the
// cover and title, then opens the cover file, the book interior, the PDF, and
// the download.
export default function StorybookPrintables() {
  const { setting, loading: settingLoading } = useSiteSetting();
  const [items, setItems] = useState([]);
  const [books, setBooks] = useState(new Map());
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [openId, setOpenId] = useState("");
  const [paidPreview, setPaidPreview] = useState(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setFailed(false);
    (async () => {
      try {
        const rows = await loadPublished("Printable");
        const complete = rows.filter(
          (row) => isStoryPrintable(row) && !isActivityPackPrintable(row) && hasText(row?.title)
        );
        complete.sort((a, b) => String(a.title).localeCompare(String(b.title)));
        const found = await loadBooks(complete.map((row) => row.related_book));
        if (cancelled) return;
        setItems(complete);
        setBooks(found);
        setLoading(false);
      } catch {
        if (cancelled) return;
        setItems([]);
        setFailed(true);
        setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  if (settingLoading) return <PageLoader />;

  return (
    <PageShell
      setting={setting}
      seo={{
        title: "Story Printables",
        description:
          "Complete storybook files with the cover, the interior, the PDF, and the download.",
        path: "/storybook-printables",
      }}
    >
      <div className="container-pad mx-auto max-w-pad py-10">
        <nav className="mb-6 flex items-center gap-1.5 text-sm text-muted-foreground">
          <Link to="/" className="hover:text-primary">Home</Link>
          <ChevronRight className="h-3.5 w-3.5" />
          <span className="font-medium text-foreground">Story Printables</span>
        </nav>
        <h1 className="text-4xl font-extrabold text-foreground md:text-5xl">Story Printables</h1>
        <p className="mt-2 max-w-2xl text-muted-foreground">
          Complete books, each with its cover, interior, PDF, and download.
        </p>
        <PrintSectionTabs current="story-printables" />
        {loading ? (
          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="h-80 animate-pulse rounded-2xl bg-muted" />
            ))}
          </div>
        ) : failed ? (
          <div className="mt-8">
            <LoadError noun="storybook printables" onRetry={() => setReloadKey((k) => k + 1)} />
          </div>
        ) : (
          <>
            <p className="mt-6 text-sm text-muted-foreground">
              {items.length} story printable{items.length === 1 ? "" : "s"}
            </p>
            <div className="mt-5 grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {items.map((item) => {
                const book = books.get(item.related_book);
                const cover = resolveImage(item) || resolveImage(book) || fileUrl(book?.coverImageUrl);
                const coverFile = fileUrl(book?.coverWrapPdfUrl) || fileUrl(book?.coverImageUrl) || cover;
                const paid = isPaidStoryBook(book);
                const pdf = paid
                  ? ""
                  : fileUrl(publicShelfFileUrl(item.downloadUrl)) ||
                    fileUrl(publicShelfFileUrl(book?.completePdfUrl));
                const interior = book?.slug ? `/books/${book.slug}` : "";
                const detail = `/printables/${item.slug || item.id}`;
                return (
                  <React.Fragment key={item.id}>
                  <article className="flex flex-col rounded-2xl border border-border bg-card p-3 soft-shadow">
                    <Link to={detail} className="block" aria-label={`Open ${item.title}`}>
                      <div className="relative aspect-[3/4] overflow-hidden rounded-[8px] border border-border bg-background">
                        <RecordImage record={item} src={cover} title={item.title} icon={FileText} fit="contain" />
                      </div>
                      <h2 className="mt-3 break-words font-serif text-lg font-semibold leading-snug text-foreground">
                        {item.title}
                      </h2>
                    </Link>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {coverFile && (
                        <a href={coverFile} target="_blank" rel="noopener noreferrer" className={ACTION}>
                          <ImageIcon className="h-3.5 w-3.5" /> Cover
                        </a>
                      )}
                      {interior && (
                        <Link to={interior} className={ACTION}>
                          <BookOpen className="h-3.5 w-3.5" /> Interior
                        </Link>
                      )}
                      {paid ? (
                        <StoryPdfActions
                          printableId={item.id}
                          bookSlug={book?.slug || ""}
                          previewing={paidPreview?.id === item.id}
                          onFile={(url, mode) => {
                            if (mode === "hide") {
                              setPaidPreview(null);
                              return;
                            }
                            if (mode === "preview") setPaidPreview({ id: item.id, url });
                            else window.open(url, "_blank", "noopener,noreferrer");
                          }}
                        />
                      ) : (
                        pdf && (
                          <>
                            <button
                              type="button"
                              onClick={() => setOpenId((current) => (current === item.id ? "" : item.id))}
                              className={ACTION}
                              aria-expanded={openId === item.id}
                            >
                              <FileText className="h-3.5 w-3.5" /> {openId === item.id ? "Hide preview" : "Open on screen"}
                            </button>
                            <a href={pdf} download target="_blank" rel="noopener noreferrer" className={ACTION}>
                              <Download className="h-3.5 w-3.5" /> Download
                            </a>
                          </>
                        )
                      )}
                    </div>
                  </article>
                  {paid && paidPreview?.id === item.id && paidPreview.url && (
                    <div className="rounded-2xl border border-border bg-card p-4 sm:col-span-2 lg:col-span-3 xl:col-span-4">
                      <h2 className="font-serif text-lg font-semibold text-foreground">{item.title}</h2>
                      <div className="mt-3">
                        <PdfPageBatch url={paidPreview.url} title={item.title} />
                      </div>
                    </div>
                  )}
                  {!paid && openId === item.id && pdf && (
                    <div className="rounded-2xl border border-border bg-card p-4 sm:col-span-2 lg:col-span-3 xl:col-span-4">
                      <h2 className="font-serif text-lg font-semibold text-foreground">{item.title}</h2>
                      <div className="mt-3">
                        <PdfPageBatch url={pdf} title={item.title} />
                      </div>
                    </div>
                  )}
                  </React.Fragment>
                );
              })}
            </div>
          </>
        )}
      </div>
    </PageShell>
  );
}
