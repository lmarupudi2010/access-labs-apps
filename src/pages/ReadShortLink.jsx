import React, { useEffect, useRef, useState } from "react";
import { Link, Navigate, useParams } from "react-router-dom";
import { ArrowLeft, BookOpen } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import PageShell from "@/components/layout/PageShell";
import PageLoader from "@/components/layout/PageLoader";
import { resolveReadBook } from "@/lib/readBookResolve";
import { applyPromoCode, promoAutoApplied, promoCodeFrom, readPromoPass } from "@/lib/promoPass";
import { isColoringBook } from "@/lib/coloringBooks";
import { legacyColoringSlug, onlineColoringPathForBook } from "@/lib/onlineColoringTarget";

// Permanent short link from the printed QR campaign: /read/{slug}.
// Resolves the book with the frozen QR slug rule, redeems the site's free-week
// promo once for this browser, then hands off to the existing reader route
// /read-along/{bookId}?source=qr so narration, entitlement gating and the
// language picker behave exactly as they do from the catalog — but a first scan
// opens on audio with nothing to type and no account.
// Coloring books are different: their printed QRs still use /read/{slug}, but a
// scan must open the on-screen coloring page, not the narrated reader.
export default function ReadShortLink() {
  const { slug } = useParams();
  const { setting, loading: settingLoading } = useSiteSetting();
  const [status, setStatus] = useState("loading");
  const [bookId, setBookId] = useState(null);
  const [coloringPath, setColoringPath] = useState("");
  // Holds the resolved id so a stalled network call can still hand off instead
  // of leaving the visitor on a spinner.
  const resolvedRef = useRef(null);
  const coloringRef = useRef("");

  useEffect(() => {
    let cancelled = false;
    resolvedRef.current = null;
    coloringRef.current = "";
    (async () => {
      setStatus("loading");
      setColoringPath("");
      // The one rule for turning a printed address into its published book,
      // shared with the /listen/{slug} door on the book interiors.
      // A printed coloring code from before a title change names the old
      // address; it still opens the book it was printed for.
      const found = await resolveReadBook(
        legacyColoringSlug(slug) || slug,
        window.location.search
      );
      if (cancelled) return;
      if (!found) {
        setStatus("notfound");
        return;
      }
      resolvedRef.current = found.id;

      // Printed coloring codes still say /read/{slug}. Send them to Color online.
      const colorPath = onlineColoringPathForBook(found, window.location.search);
      if (colorPath) {
        coloringRef.current = colorPath;
        setColoringPath(colorPath);
        setBookId(found.id);
        setStatus("redirect");
        return;
      }

      // A scan is one step: redeem the site's free-week promo once for this
      // browser so the reader opens with narration instead of the lock. If the
      // code is refused (used up, switched off) the reader still opens and shows
      // its own locked state with the one-tap button and the code box.
      // A coloring book has nothing to narrate, so it never spends a redemption.
      if (!isColoringBook(found) && !readPromoPass() && !promoAutoApplied()) {
        await Promise.race([
          applyPromoCode(promoCodeFrom(setting)).catch(() => null),
          new Promise((resolve) => setTimeout(resolve, 8000)),
        ]);
        if (cancelled) return;
      }
      setBookId(found.id);
      setStatus("redirect");
    })();
    // Never leave a scan on a spinner: once the book is known, hand off anyway.
    const stall = setTimeout(() => {
      if (cancelled) return;
      setStatus((current) => {
        if (current !== "loading") return current;
        return resolvedRef.current || coloringRef.current ? "redirect" : "notfound";
      });
    }, 15000);
    return () => {
      cancelled = true;
      clearTimeout(stall);
    };
  }, [slug, setting]);

  if (status === "redirect" && (coloringPath || coloringRef.current)) {
    return <Navigate to={coloringPath || coloringRef.current} replace />;
  }

  if (status === "redirect" && (bookId || resolvedRef.current)) {
    // Anything the code carried (?page=…) survives the hand-off, so a scan can
    // open the reader at a particular page.
    const nextParams = new URLSearchParams(window.location.search);
    nextParams.set("source", "qr");
    return (
      <Navigate
        to={`/read-along/${bookId || resolvedRef.current}?${nextParams.toString()}`}
        replace
      />
    );
  }
  if (settingLoading || status === "loading") return <PageLoader />;

  return (
    <PageShell
      setting={setting}
      seo={{
        title: "Opening your book",
        description: "Taking you to the book you asked for.",
      }}
    >
      <div className="container-pad mx-auto max-w-pad py-16">
        <div className="rounded-2xl border border-dashed border-border bg-muted/40 p-10 md:p-12 text-center">
          <BookOpen className="w-10 h-10 mx-auto text-primary/40" strokeWidth={1.5} />
          <h1 className="mt-4 text-2xl font-extrabold text-foreground">We couldn&apos;t find that book</h1>
          <p className="mt-2 text-muted-foreground">
            This read-along link may be mistyped, or the book may no longer be available.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-6">
            <Link to="/books" className="inline-flex items-center gap-1.5 text-primary font-semibold">
              <ArrowLeft className="w-4 h-4" /> Browse the library
            </Link>
            <Link to="/" className="inline-flex items-center gap-1.5 text-primary font-semibold">
              Go to the home page
            </Link>
          </div>
        </div>
      </div>
    </PageShell>
  );
}