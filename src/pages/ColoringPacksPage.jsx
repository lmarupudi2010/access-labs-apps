import React, { useEffect, useState } from "react";
import { Link, Navigate, useLocation, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Loader2, Printer } from "lucide-react";
import { base44 } from "@/api/base44Client";
import PageShell from "@/components/layout/PageShell";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import { isColoringType } from "@/lib/bookType";
import { isColoringPackProduct } from "@/lib/digitalProducts";
import { findPilotForBook, onlineColoringPathForBook } from "@/lib/onlineColoringTarget";
import ColoringCanvas from "@/components/coloring/ColoringCanvas";
import ColoringPageQr from "@/components/coloring/qr/ColoringPageQr";
import { coloringPackPageUrl, coloringPackPrintLabel } from "@/lib/coloringQr";
import { printPackSheets } from "@/lib/printColoringPdf";
import {
  COLORING_BOOKS,
  COLORING_PACKS_PATH,
  COLORING_PILOT,
  coloringBookPath,
  coloringPackPagePath,
  findColoringBook,
  findColoringPage,
} from "@/lib/coloringPilot";

function bookLine(book) {
  const count = `${book.pages.length} pictures`;
  if (book.ages) return `${book.ages} · ${count}`;
  return count;
}

// ColoringPageQr needs an id, and the printed address uses the slug.
function qrBook(book) {
  return { id: book.slug, slug: book.slug, title: book.title };
}

function packSheets(book, pages) {
  return pages.map((item) => ({
    imageUrl: item.src,
    qrUrl: coloringPackPageUrl(book.slug, item.number),
    label: coloringPackPrintLabel(book, item.number),
  }));
}

function PackPrintButton({ book, pages, label }) {
  const [printing, setPrinting] = useState(false);
  const [progress, setProgress] = useState(null);

  const handlePrint = async () => {
    if (printing || !pages.length) return;
    setPrinting(true);
    setProgress(null);
    try {
      await printPackSheets(packSheets(book, pages), {
        onProgress: (page, total) => setProgress({ page, total }),
      });
    } finally {
      setPrinting(false);
      setProgress(null);
    }
  };

  const text = printing
    ? progress
      ? `${progress.page}/${progress.total}`
      : "Preparing…"
    : label;

  return (
    <button
      type="button"
      onClick={handlePrint}
      disabled={printing || !pages.length}
      className="inline-flex min-h-11 items-center gap-2 rounded-2xl border border-border bg-card px-4 py-2 text-sm font-semibold text-foreground hover:border-primary/40 disabled:cursor-not-allowed disabled:opacity-60"
    >
      {printing ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Printer className="h-4 w-4" aria-hidden="true" />}
      {text}
    </button>
  );
}

// Print → Coloring packs. The shelf lists the books that color on screen.
// A picture opens the fill canvas. Nothing is downloaded.
export default function ColoringPacksPage() {
  const { book: bookParam, picture: pictureParam } = useParams();
  const { setting } = useSiteSetting();
  const navigate = useNavigate();
  const { key: visitKey } = useLocation();
  const legacyPicture = bookParam && !pictureParam && /^\d+$/.test(bookParam) ? bookParam : null;
  const slug = legacyPicture ? COLORING_PILOT.slug : bookParam;
  const picture = legacyPicture || pictureParam;
  const book = slug ? findColoringBook(slug) : null;
  const page = picture ? findColoringPage(book, picture) : null;
  const [catalogPacks, setCatalogPacks] = useState([]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const books = [];
      let cursor;
      try {
        do {
          const pageResult = await base44.entities.Book.filter(
            { isPublished: true },
            { sort: "title", limit: 500, ...(cursor ? { cursor } : {}) }
          );
          const rows = Array.isArray(pageResult) ? pageResult : pageResult?.items || [];
          books.push(...rows);
          cursor = !Array.isArray(pageResult) && pageResult?.has_more ? pageResult.next_cursor : null;
          if (!rows.length) break;
        } while (cursor);
      } catch {
        /* the shelf still lists the on-screen packs */
      }
      let products = [];
      try {
        const productResult = await base44.entities.DigitalProduct.filter({ isPublished: true }, "title", 300);
        products = Array.isArray(productResult) ? productResult : productResult?.items || [];
      } catch {
        products = [];
      }
      if (cancelled) return;
      const bookRows = books.filter((item) => isColoringType(item) && !findPilotForBook(item));
      const listedTitles = new Set(bookRows.map((item) => String(item.title || "").trim().toLowerCase()));
      COLORING_BOOKS.forEach((item) => listedTitles.add(String(item.title || "").trim().toLowerCase()));
      const productRows = products.filter((item) => {
        if (!isColoringPackProduct(item)) return false;
        const title = String(item.title || "").trim().toLowerCase();
        return title && !listedTitles.has(title);
      });
      setCatalogPacks([
        ...bookRows.map((item) => ({
          key: `book-${item.id}`,
          title: item.title,
          href: `/books/${item.slug || item.id}`,
          colorHref: onlineColoringPathForBook(item, "?page=1"),
          cover: item.coverImageUrl || "",
        })),
        ...productRows.map((item) => ({
          key: `product-${item.id}`,
          title: item.title,
          href: `/catalog/digital/${item.id}`,
          colorHref: (item.page_previews || []).length ? `/catalog/digital/${item.id}?color=1` : "",
          cover: item.imageUrl || item.preview_images?.[0] || "",
        })),
      ]);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  if (legacyPicture && page) {
    return <Navigate to={coloringPackPagePath(book.slug, page.number)} replace />;
  }

  if ((slug && !book) || (picture && !page)) {
    return (
      <PageShell
        setting={setting}
        seo={{
          title: "Coloring page not found",
          description: "That coloring page is not in this pack.",
          path: picture ? `${COLORING_PACKS_PATH}/${slug}/${picture}` : `${COLORING_PACKS_PATH}/${slug}`,
        }}
      >
        <div className="container-pad mx-auto max-w-pad py-10">
          <h1 className="font-display text-3xl font-extrabold text-foreground">Coloring page not found</h1>
          <Link to={COLORING_PACKS_PATH} className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-primary">
            <ArrowLeft className="h-4 w-4" /> Back to coloring packs
          </Link>
        </div>
      </PageShell>
    );
  }

  if (page) {
    const turnTo = (number) =>
      findColoringPage(book, number)
        ? () => navigate(coloringPackPagePath(book.slug, number), { replace: true })
        : undefined;
    return (
      <PageShell
        setting={setting}
        hideFooter
        seo={{
          title: `${book.title}, picture ${page.number}`,
          description: `Color the ${page.title.toLowerCase()} on the screen. Pick a color and tap the picture.`,
          path: coloringPackPagePath(book.slug, page.number),
        }}
      >
        <div className="container-pad mx-auto max-w-pad py-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Link
              to={coloringBookPath(book.slug)}
              className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-primary"
            >
              <ArrowLeft className="h-4 w-4" /> {book.title}
            </Link>
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="text-sm font-semibold text-muted-foreground">
                {book.title}, picture {page.number}
              </h1>
              <PackPrintButton book={book} pages={[page]} label="Print this page" />
            </div>
          </div>
          <div className="mt-3 flex gap-2 overflow-x-auto pb-1" aria-label="Pictures in this pack">
            {book.pages.map((item) => (
              <Link
                key={item.number}
                to={coloringPackPagePath(book.slug, item.number)}
                aria-current={item.number === page.number ? "page" : undefined}
                aria-label={`Picture ${item.number}, ${item.title}`}
                className={`inline-flex h-11 min-w-11 items-center justify-center rounded-xl border px-3 text-sm font-bold ${
                  item.number === page.number
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-card text-foreground"
                }`}
              >
                {item.number}
              </Link>
            ))}
          </div>
          <div className="mt-4">
            <ColoringCanvas
              lineArtUrl={page.src}
              title={`${book.title}, ${page.title}`}
              slug={book.slug}
              pageNumber={page.number}
              openKey={visitKey}
              onPrevious={turnTo(page.number - 1)}
              onNext={turnTo(page.number + 1)}
            />
          </div>
        </div>
      </PageShell>
    );
  }

  if (book) {
    return (
      <PageShell
        setting={setting}
        seo={{
          title: book.title,
          description: `${bookLine(book)}. Pick a picture, pick a color, and tap to fill. No download.`,
          path: coloringBookPath(book.slug),
        }}
      >
        <div className="container-pad mx-auto max-w-pad py-8">
          <Link
            to={COLORING_PACKS_PATH}
            className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-primary"
          >
            <ArrowLeft className="h-4 w-4" /> Coloring packs
          </Link>
          <h1 className="mt-3 font-display text-3xl font-extrabold text-foreground md:text-4xl">
            {book.title}
          </h1>
          <p className="mt-2 max-w-xl text-muted-foreground">
            {bookLine(book)}. Pick a picture, pick a color, and tap to fill. The lines stay put. Nothing downloads unless you choose to keep it.
          </p>
          <ColoringPageQr
            book={qrBook(book)}
            pageNumber={1}
            url={coloringPackPageUrl(book.slug, 1)}
            label={coloringPackPrintLabel(book, 1)}
          />
          <div className="mt-4">
            <PackPrintButton book={book} pages={book.pages} label="Print coloring" />
          </div>

          <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {book.pages.map((item) => (
              <Link
                key={item.number}
                to={coloringPackPagePath(book.slug, item.number)}
                className="overflow-hidden rounded-2xl border border-border bg-card text-left transition-colors hover:border-primary/50"
              >
                <div className={`bg-white ${book.slug === "kids-mandala" ? "aspect-square" : "aspect-[3/4]"}`}>
                  <img
                    src={item.src}
                    alt={`${item.title}, picture ${item.number}`}
                    className="h-full w-full object-contain"
                  />
                </div>
                <span className="block px-3 py-3 text-sm font-bold text-foreground">
                  {item.number}. {item.title}
                </span>
              </Link>
            ))}
          </div>
        </div>
      </PageShell>
    );
  }

  return (
    <PageShell
      setting={setting}
      seo={{
        title: "Coloring packs",
        description: "Every coloring pack, with Color on screen when a picture can be colored here. Pick a color and tap. No download.",
        path: COLORING_PACKS_PATH,
      }}
    >
      <div className="container-pad mx-auto max-w-pad py-8">
        <p className="text-xs font-bold uppercase tracking-wide text-primary">Color on the screen</p>
        <h1 className="mt-2 font-display text-3xl font-extrabold text-foreground md:text-4xl">
          Coloring packs
        </h1>
        <p className="mt-2 max-w-xl text-muted-foreground">
          Every coloring pack is listed here. Pick a book, then a picture. Pick a color and tap to fill. The lines stay put. Nothing downloads unless you choose to keep it.
        </p>
        <ColoringPageQr
          book={qrBook(COLORING_PILOT)}
          pageNumber={1}
          url={coloringPackPageUrl(COLORING_PILOT.slug, 1)}
          label={coloringPackPrintLabel(COLORING_PILOT, 1)}
        />

        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          {COLORING_BOOKS.map((item) => (
            <Link
              key={item.slug}
              to={coloringBookPath(item.slug)}
              className="overflow-hidden rounded-2xl border border-border bg-card text-left transition-colors hover:border-primary/50"
            >
              <div className="aspect-[4/3] bg-white">
                <img
                  src={item.pages[0].src}
                  alt=""
                  className="h-full w-full object-contain"
                />
              </div>
              <span className="block px-4 py-4">
                <span className="block text-lg font-bold text-foreground">{item.title}</span>
                <span className="mt-1 block text-sm text-muted-foreground">{bookLine(item)}</span>
                <span className="mt-3 inline-flex min-h-11 items-center rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground">
                  Color on screen
                </span>
              </span>
            </Link>
          ))}
        </div>

        <ul className="mt-8 grid gap-4 sm:grid-cols-2">
          {catalogPacks.map((item) => (
            <li key={item.key} className="overflow-hidden rounded-2xl border border-border bg-card">
              {item.cover ? (
                <img src={item.cover} alt="" className="aspect-[4/3] w-full bg-white object-contain" />
              ) : null}
              <div className="px-4 py-4">
                <Link to={item.href} className="text-lg font-bold text-foreground hover:text-primary">
                  {item.title}
                </Link>
                {item.colorHref ? (
                  <Link
                    to={item.colorHref}
                    className="mt-3 inline-flex min-h-11 items-center rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground"
                  >
                    Color on screen
                  </Link>
                ) : (
                  <p className="mt-3 text-sm text-muted-foreground">This pack has no page to color on the screen yet.</p>
                )}
              </div>
            </li>
          ))}
        </ul>
      </div>
    </PageShell>
  );
}