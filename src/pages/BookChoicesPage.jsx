import React, { useEffect, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import PageShell from "@/components/layout/PageShell";
import PageLoader from "@/components/layout/PageLoader";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import { resolveReadBook } from "@/lib/readBookResolve";
import { findBookPdfPrintable } from "@/lib/bookPrintable";
import { publicFileUrl } from "@/lib/coverUrl";
import { printPdfPages } from "@/lib/printColoringPdf";
import { fetchBookFiles } from "@/lib/bookFiles";
import {
  coloringChoiceUrl,
  kindleChoiceUrl,
  readForMeUrl,
  readMyselfChoiceUrl,
} from "@/lib/bookChoices";

// The master QR on a printed back cover: /choices/{slug}?coloring={page}.
// It names the book and offers the same four destinations as the codes below it.
export default function BookChoicesPage() {
  const { slug } = useParams();
  const [searchParams] = useSearchParams();
  const coloringPage = Number(searchParams.get("coloring"));
  const { setting, loading: settingLoading } = useSiteSetting();
  const [state, setState] = useState({ status: "loading" });
  const [printing, setPrinting] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const book = await resolveReadBook(slug).catch(() => null);
      if (cancelled) return;
      if (!book || book.isPublished === false) {
        setState({ status: "missing" });
        return;
      }
      const printable = await findBookPdfPrintable(book).catch(() => null);
      // A paid book's own files come from the server, and only to a reader its
      // purchase or membership covers; everyone else is sent to the site's
      // reader, which checks access itself.
      const bookFiles = await fetchBookFiles(book.id);
      const unlocked = bookFiles?.files || {};
      const pdfUrl = printable?.downloadUrl
        ? publicFileUrl(String(printable.downloadUrl).trim())
        : String(unlocked.completePdf || "").trim();
      const readMyselfPdf = String(unlocked.readToMyselfPdf || "").trim();
      if (cancelled) return;
      setState({
        status: "ready",
        title: book.title || "This book",
        readForMe: readForMeUrl(book),
        readMyself: readMyselfChoiceUrl(
          { ...book, readToMyselfUrl: unlocked.readToMyself || "" },
          pdfUrl || readMyselfPdf
        ),
        readMyselfPdf,
        kindle: kindleChoiceUrl(book),
        coloring: coloringChoiceUrl(book, coloringPage),
      });
    })();
    return () => {
      cancelled = true;
    };
  }, [slug, coloringPage]);

  const handlePrint = async () => {
    if (!state.readMyselfPdf || printing) return;
    setPrinting(true);
    try {
      await printPdfPages(state.readMyselfPdf);
    } catch {
      window.open(state.readMyselfPdf, "_blank", "noopener,noreferrer");
    } finally {
      setPrinting(false);
    }
  };

  if (settingLoading || state.status === "loading") return <PageLoader />;

  if (state.status !== "ready") {
    return (
      <PageShell setting={setting}>
        <div className="container-pad mx-auto max-w-pad py-16 text-center">
          <h1 className="text-2xl font-extrabold text-foreground">That book was not found</h1>
          <Link to="/books" className="mt-4 inline-flex font-semibold text-primary">
            Browse the library
          </Link>
        </div>
      </PageShell>
    );
  }

  const choices = [
    { label: "Read for Me", detail: "Listen while the story is read aloud", href: state.readForMe },
    {
      label: "Read Myself",
      detail: state.readMyself.source === "printable" || state.readMyself.source === "readToMyselfUrl"
        ? "Open the digital PDF"
        : "Open the digital reader",
      href: state.readMyself.url,
    },
    {
      label: "Kindle KDP",
      detail: state.kindle.url ? "Open the Kindle listing" : "No Kindle ASIN is listed for this book",
      href: state.kindle.url,
    },
    {
      label: "Coloring",
      detail: state.coloring ? `Color page ${coloringPage}` : "The coloring page number was not on this code",
      href: state.coloring,
    },
  ];

  return (
    <PageShell setting={setting}>
      <div className="container-pad mx-auto max-w-pad py-12">
        <p className="text-sm font-semibold text-primary">Choose how to open</p>
        <h1 className="mt-2 text-3xl font-extrabold text-foreground">{state.title}</h1>
        <ul className="mt-8 space-y-3">
          {choices.map((choice) => (
            <li key={choice.label}>
              {choice.href ? (
                <a
                  href={choice.href}
                  className="block rounded-2xl border border-border bg-card px-5 py-4 hover:border-primary/40"
                >
                  <span className="block text-lg font-bold text-foreground">{choice.label}</span>
                  <span className="mt-1 block text-sm text-muted-foreground">{choice.detail}</span>
                </a>
              ) : (
                <div className="rounded-2xl border border-dashed border-border bg-muted/40 px-5 py-4">
                  <span className="block text-lg font-bold text-foreground">{choice.label}</span>
                  <span className="mt-1 block text-sm text-muted-foreground">{choice.detail}</span>
                </div>
              )}
              {choice.label === "Coloring" && state.readMyselfPdf && (
                <div className="mt-2 flex flex-wrap gap-2">
                  <a
                    href={state.readMyselfPdf}
                    download
                    className="inline-flex rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground"
                  >
                    Download PDF
                  </a>
                  <button
                    type="button"
                    onClick={handlePrint}
                    disabled={printing}
                    className="inline-flex rounded-xl border border-border bg-card px-4 py-2 text-sm font-semibold text-foreground disabled:opacity-60"
                  >
                    {printing ? "Preparing…" : "Print"}
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      </div>
    </PageShell>
  );
}
