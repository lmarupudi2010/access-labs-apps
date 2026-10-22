import React, { useEffect, useRef, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { ArrowLeft, Lock } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import { useAuth } from "@/lib/AuthContext";
import { getProgress } from "@/lib/readerProgress";
import PageShell from "@/components/layout/PageShell";
import { applySeo } from "@/lib/seo";
import PageLoader from "@/components/layout/PageLoader";
import PageReader from "@/components/reader/PageReader";
import HtmlReader from "@/components/reader/HtmlReader";

// Public Ready-to-Publish reader. Loads a book that has a "Ready to Publish"
// Release stage and applies the entitlement gate (free books open; paid books
// require a subscription/purchase). Reuses the same PageReader / HtmlReader as
// the entitled read-along, so navigation + audio behave identically.
export default function ReadyBookReader() {
  const { bookId } = useParams();
  const { setting, loading } = useSiteSetting();
  const { isAuthenticated, user } = useAuth();
  const [data, setData] = useState(null);
  const [status, setStatus] = useState("loading");
  const [initialPage, setInitialPage] = useState(1);
  const explicitPageRef = useRef(false);

  // Read ?page= (Continue Reading). When absent, resume at the last-saved page.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const p = parseInt(params.get("page"), 10);
    if (Number.isFinite(p) && p > 0) {
      explicitPageRef.current = true;
      setInitialPage(p);
    } else {
      explicitPageRef.current = false;
      setInitialPage(1);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    setStatus("loading");
    (async () => {
      try {
        const res = await base44.functions.invoke("getReadyBookContent", { bookId });
        if (cancelled) return;
        const d = res.data || res;
        if (d.hasAccess) {
          // Resume at the last-saved page when no explicit page was requested
          // and this is the page-by-page reader (no immersive HTML).
          if (!explicitPageRef.current && !d.readerHtml && user?.id) {
            const p = await getProgress(bookId);
            if (cancelled) return;
            if (p && (p.currentPage || p.highestPage)) {
              setInitialPage(Math.max(1, p.currentPage || p.highestPage || 1));
            }
          }
          if (cancelled) return;
          setData(d);
          setStatus("ready");
        } else {
          setData(d);
          // A locked, not-yet-public book intentionally carries no metadata, so
          // the state follows the reason rather than the presence of a record.
          setStatus(d.book || (d.reason && d.reason !== "not_found") ? "locked" : "notfound");
        }
      } catch {
        if (!cancelled) setStatus("notfound");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [bookId, user?.id]);

  // The reader is a public page, so it carries its own title and description.
  useEffect(() => {
    applySeo({
      title: "Read a book",
      description:
        "Read this book page by page in your browser, with narration and text that follows along.",
    });
  }, []);

  if (loading || status === "loading") return <PageLoader />;

  if (status === "notfound") {
    return (
      <PageShell setting={setting}>
        <div className="container-pad mx-auto max-w-xl py-16 text-center">
          <h1 className="text-2xl font-extrabold text-foreground">Book not found</h1>
          <p className="mt-2 text-muted-foreground">This book isn't available for preview yet.</p>
          <Link to="/ReadyBooks" className="mt-4 inline-flex items-center gap-1.5 text-primary font-semibold">
            <ArrowLeft className="w-4 h-4" /> Back to previews
          </Link>
        </div>
      </PageShell>
    );
  }

  if (status === "locked") {
    return (
      <PageShell setting={setting}>
        <div className="container-pad mx-auto max-w-xl py-16 text-center">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-muted text-muted-foreground mb-5">
            <Lock className="w-8 h-8" strokeWidth={1.5} />
          </div>
          <h1 className="text-2xl md:text-3xl font-extrabold text-foreground">This preview is locked</h1>
          <p className="mt-2 text-muted-foreground">
            {data?.reason === "auth_required"
              ? "Sign in to access this preview."
              : "Subscribe to preview this book before it's released."}
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <Link
              to="/Catalog/Books"
              className="px-5 py-3 rounded-xl bg-primary text-primary-foreground font-semibold hover:bg-primary/90 transition-colors"
            >
              Browse books
            </Link>
            {!isAuthenticated && (
              <Link
                to="/login"
                className="px-5 py-3 rounded-xl bg-muted text-foreground font-semibold hover:bg-muted/70 transition-colors"
              >
                Sign in
              </Link>
            )}
          </div>
        </div>
      </PageShell>
    );
  }

  // ready — reuse the existing readers.
  const book = data.book;
  const back = () => {
    window.location.href = "/ReadyBooks";
  };
  if (data.readerHtml) {
    return <HtmlReader book={book} readerHtml={data.readerHtml} onExit={back} />;
  }
  return (
    <PageReader
      book={book}
      content={data}
      userId={user?.id}
      initialPage={initialPage}
      pdfSignedUrl={data.pdfSignedUrl}
      onExit={back}
    />
  );
}