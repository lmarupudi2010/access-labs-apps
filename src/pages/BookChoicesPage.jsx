import React, { useEffect, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import PageShell from "@/components/layout/PageShell";
import PageLoader from "@/components/layout/PageLoader";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import { resolveReadBook } from "@/lib/readBookResolve";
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

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const book = await resolveReadBook(slug).catch(() => null);
      if (cancelled) return;
      if (!book || book.isPublished === false) {
        setState({ status: "missing" });
        return;
      }
      if (cancelled) return;
      setState({
        status: "ready",
        title: book.title || "This book",
        readForMe: readForMeUrl(book),
        readMyself: readMyselfChoiceUrl(book),
        kindle: kindleChoiceUrl(book),
        coloring: coloringChoiceUrl(book, coloringPage),
      });
    })();
    return () => {
      cancelled = true;
    };
  }, [slug, coloringPage]);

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
      detail: "Open the digital reader",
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
            </li>
          ))}
        </ul>
      </div>
    </PageShell>
  );
}
