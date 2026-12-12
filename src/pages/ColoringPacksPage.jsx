import React, { useState } from "react";
import { Link, Navigate, useParams } from "react-router-dom";
import { ArrowLeft, Loader2, Printer } from "lucide-react";
import PageShell from "@/components/layout/PageShell";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import ColoringCanvas from "@/components/coloring/ColoringCanvas";
import ColoringPageQr from "@/components/coloring/qr/ColoringPageQr";
import { coloringPackPageUrl, coloringPackPrintLabel } from "@/lib/coloringQr";
import { printPackSheets } from "@/lib/printColoringPdf";
import {
  COLORING_BOOKS,
  COLORING_PACKS_CATALOG,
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
  const legacyPicture = bookParam && !pictureParam && /^\d+$/.test(bookParam) ? bookParam : null;
  const slug = legacyPicture ? COLORING_PILOT.slug : bookParam;
  const picture = legacyPicture || pictureParam;
  const book = slug ? findColoringBook(slug) : null;
  const page = picture ? findColoringPage(book, picture) : null;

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
              key={page.src}
              lineArtUrl={page.src}
              title={`${book.title}, ${page.title}`}
              slug={book.slug}
              pageNumber={page.number}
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
        description: "Color My First Colors and Kids Mandala on the screen. Pick a color and tap the picture. No download.",
        path: COLORING_PACKS_PATH,
      }}
    >
      <div className="container-pad mx-auto max-w-pad py-8">
        <p className="text-xs font-bold uppercase tracking-wide text-primary">Color on the screen</p>
        <h1 className="mt-2 font-display text-3xl font-extrabold text-foreground md:text-4xl">
          Coloring packs
        </h1>
        <p className="mt-2 max-w-xl text-muted-foreground">
          Pick a book, then a picture. Pick a color and tap to fill. The lines stay put. Nothing downloads unless you choose to keep it.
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
              </span>
            </Link>
          ))}
        </div>

        <p className="mt-8 text-sm text-muted-foreground">
          These two books color on the screen. The other coloring packs are still here to look through.{" "}
          <Link to={COLORING_PACKS_CATALOG} className="font-semibold text-primary">
            See the other coloring packs
          </Link>
          .
        </p>
      </div>
    </PageShell>
  );
}