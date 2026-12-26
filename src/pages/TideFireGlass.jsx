import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import PageShell from "@/components/layout/PageShell";
import PageLoader from "@/components/layout/PageLoader";
import { applySeo } from "@/lib/seo";
import TideHero from "@/components/tide/TideHero";
import TideFeatures from "@/components/tide/TideFeatures";
import TideStory from "@/components/tide/TideStory";
import TideEditions from "@/components/tide/TideEditions";
import TideClosing from "@/components/tide/TideClosing";
import FictionLock from "@/components/books/FictionLock";
import { readFictionUnlock } from "@/lib/restrictedBooks";

// A dedicated landing page for Tide, Fire and Glass: the cover, the blurb, the
// cast the blurb names, and the two ways in. Every fact on it — title, author,
// ages, page count, price, cover, blurb, editions — comes from the book records
// themselves, so the page follows the catalogue rather than a copy of it.
const SLUG = "tide-fire-and-glass";
const TELUGU_SLUG = "agni-gajula-alalu";

export default function TideFireGlass() {
  const { setting, loading } = useSiteSetting();
  const [book, setBook] = useState(null);
  const [telugu, setTelugu] = useState(null);
  const [ready, setReady] = useState(false);
  const [fictionOk, setFictionOk] = useState(readFictionUnlock);

  useEffect(() => {
    applySeo({
      title: "Tide, Fire and Glass — A Novel for Ages 16+ | Access Labs Apps",
      description: fictionOk
        ? "One borrowed dress. Two billionaire partners. Three hearts with everything to lose. Read Tide, Fire and Glass with narrated read-along, or buy the book."
        : "Tide, Fire and Glass is a novel for readers aged 16 and over. A grown-up confirms their age before the story opens.",
      path: "/tide-fire-and-glass",
    });
  }, [fictionOk]);

  useEffect(() => {
    let alive = true;
    Promise.all([
      base44.entities.Book.filter({ slug: SLUG }),
      base44.entities.Book.filter({ slug: TELUGU_SLUG }),
    ])
      .then(([english, teluguEdition]) => {
        if (!alive) return;
        setBook((english.items || english)[0] || null);
        setTelugu((teluguEdition.items || teluguEdition)[0] || null);
      })
      .finally(() => {
        if (alive) setReady(true);
      });
    return () => {
      alive = false;
    };
  }, []);

  if (loading || !ready) return <PageLoader />;

  if (!fictionOk) {
    return (
      <PageShell setting={setting}>
        <FictionLock
          book={book || { slug: SLUG, title: "Tide, Fire and Glass", age_min: 16, ageRange: "Ages 16+" }}
          onUnlock={() => setFictionOk(true)}
        />
      </PageShell>
    );
  }

  if (!book) {
    return (
      <PageShell setting={setting}>
        <div className="container-pad mx-auto max-w-xl py-24 text-center">
          <h1 className="font-book text-3xl text-foreground">This book isn't available right now</h1>
          <p className="mt-4 font-serif text-lg leading-relaxed text-foreground/70">
            It may have been unpublished. The library has every title that is on sale today.
          </p>
          <Link
            to="/books"
            className="mt-8 inline-flex rounded-xl bg-primary px-6 py-3.5 font-semibold text-primary-foreground"
          >
            Browse the library
          </Link>
        </div>
      </PageShell>
    );
  }

  return (
    <PageShell setting={setting}>
      <TideHero book={book} />
      <TideFeatures />
      <TideStory book={book} />
      <TideEditions book={book} telugu={telugu} />
      <TideClosing book={book} />
    </PageShell>
  );
}