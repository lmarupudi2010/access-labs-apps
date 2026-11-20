import React, { useEffect, useRef, useState } from "react";
import { Link, Navigate, useParams } from "react-router-dom";
import { ArrowLeft, BookOpen } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import PageShell from "@/components/layout/PageShell";
import PageLoader from "@/components/layout/PageLoader";
import {
  editionLanguage,
  readSlug,
  stripEditionSuffix,
  unicodeSlug,
  workSlug,
} from "@/lib/readSlug";
import { languageId } from "@/lib/languages";
import { applyPromoCode, promoAutoApplied, promoCodeFrom, readPromoPass } from "@/lib/promoPass";
import { isColoringBook } from "@/lib/coloringBooks";

// Permanent short link from the printed QR campaign: /read/{slug}.
// Resolves the book with the frozen QR slug rule, redeems the site's free-week
// promo once for this browser, then hands off to the existing reader route
// /read-along/{bookId}?source=qr so narration, entitlement gating and the
// language picker behave exactly as they do from the catalog — but a first scan
// opens on audio with nothing to type and no account.
export default function ReadShortLink() {
  const { slug } = useParams();
  const { setting, loading: settingLoading } = useSiteSetting();
  const [status, setStatus] = useState("loading");
  const [bookId, setBookId] = useState(null);
  // Holds the resolved id so a stalled network call can still hand off instead
  // of leaving the visitor on a spinner.
  const resolvedRef = useRef(null);

  useEffect(() => {
    let cancelled = false;
    resolvedRef.current = null;
    (async () => {
      setStatus("loading");
      const wanted = readSlug(slug);
      const wantedUnicode = unicodeSlug(slug);
      if (!wanted && !wantedUnicode) {
        setStatus("notfound");
        return;
      }
      // A printed code can name an edition three ways: the stored address
      // ("...-telugu"), the edition's own title in its own script
      // ("సానుకూల-ఆలోచన-...") or a language tag (?lang=te). All three open that
      // edition of the story.
      const params = new URLSearchParams(window.location.search);
      const wantedLanguage =
        languageId(params.get("lang") || params.get("edition") || "") || editionLanguage(slug);

      // Fast path: the stored slug is computed with this same rule. Only a
      // published record can be opened from a printed link.
      const stored = wanted
        ? await base44.entities.Book.filter(
            { slug: wanted, isPublished: true },
            null,
            2
          ).catch(() => [])
        : [];
      let found = (stored || []).find((b) => readSlug(b.slug) === wanted) || null;

      // Safety nets: the stored address or the title in its own script, then
      // the same story without its trailing language word.
      if (!found) {
        const all = await base44.entities.Book
          .filter({ isPublished: true }, null, 500)
          .catch(() => []);
        const books = Array.isArray(all) ? all : all.items || [];
        const matches = (value) =>
          books.find(
            (b) =>
              (unicodeSlug(b.slug) && unicodeSlug(b.slug) === value) ||
              unicodeSlug(b.title) === value
          ) || null;
        found = matches(wantedUnicode);
        if (!found) {
          const base = stripEditionSuffix(wantedUnicode || wanted);
          if (base && base !== wantedUnicode) found = matches(base);
        }
      }

      // A language tag settles which edition of one story is opened.
      if (found && wantedLanguage && (found.language || "en") !== wantedLanguage) {
        const base = workSlug(found);
        const siblings = await base44.entities.Book.filter(
          { language: wantedLanguage, isPublished: true },
          null,
          100
        ).catch(() => []);
        const sibling = (siblings || []).find((b) => workSlug(b) === base) || null;
        if (sibling) found = sibling;
      }
      if (cancelled) return;
      if (!found) {
        setStatus("notfound");
        return;
      }
      resolvedRef.current = found.id;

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
        return resolvedRef.current ? "redirect" : "notfound";
      });
    }, 15000);
    return () => {
      cancelled = true;
      clearTimeout(stall);
    };
  }, [slug, setting]);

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