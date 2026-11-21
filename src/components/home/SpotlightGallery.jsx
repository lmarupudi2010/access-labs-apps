import React from "react";
import { Link } from "react-router-dom";
import { ArrowRight, BookOpen, ShieldCheck, Smartphone } from "lucide-react";
import RecordImage from "@/components/shared/RecordImage";
import BookCover from "@/components/shared/BookCover";
import { hasText } from "@/lib/homeUtils";
import { ageText } from "@/lib/ageBands";
import { appSlug } from "@/lib/addressSlugs";

const SAFETY_RE = /safety|safe|protection/i;
const TILES_PER_GROUP = 4;

// Safety apps first, then the recommended books, interleaved so the gallery
// reads as one spotlight rather than two separate rows.
function toItems(apps, books) {
  const featuredApps = apps || [];
  const safetyApps = featuredApps.filter((a) =>
    SAFETY_RE.test([a.themes, a.name, a.tagline].filter(hasText).join(" "))
  );
  const appList = (safetyApps.length ? safetyApps : featuredApps).slice(0, TILES_PER_GROUP);
  const bookList = (books || []).slice(0, TILES_PER_GROUP);

  const items = [];
  const max = Math.max(appList.length, bookList.length);
  for (let i = 0; i < max; i++) {
    if (appList[i]) items.push({ kind: "app", record: appList[i] });
    if (bookList[i]) items.push({ kind: "book", record: bookList[i] });
  }
  return items;
}

function SpotlightTile({ kind, record }) {
  const isApp = kind === "app";
  // Named addresses: /apps/{name}, /books/{slug}. A book with no slug yet keeps
  // its record-id door, which resolves to /books.
  const to = isApp
    ? `/apps/${appSlug(record)}`
    : record.slug
      ? `/books/${record.slug}`
      : `/catalog/books/${record.id}`;
  const title = isApp ? record.name : record.title;
  const meta = isApp
    ? record.tagline || record.themes
    : [ageText(record), record.themes].filter(hasText).join(" · ");

  return (
    <Link
      to={to}
      className="group relative block overflow-hidden rounded-2xl border border-border bg-muted soft-shadow focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
    >
      <div className="relative aspect-[4/5]">
        {isApp ? (
          <RecordImage
            record={record}
            title={title}
            kind="preview"
            icon={Smartphone}
            fit="cover"
            className="group-hover:scale-105 transition-transform duration-500"
          />
        ) : (
          <BookCover
            record={record}
            title={title}
            zoom
            imgClassName="transition-transform duration-500 group-hover:scale-105"
          />
        )}

        <span className="absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full bg-background/90 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-foreground backdrop-blur">
          {isApp ? (
            <ShieldCheck className="w-3.5 h-3.5 text-primary" />
          ) : (
            <BookOpen className="w-3.5 h-3.5 text-primary" />
          )}
          {isApp ? "Safety app" : "Recommended book"}
        </span>

        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-foreground/90 via-foreground/50 to-transparent p-4 pt-16">
          <h3 className="text-primary-foreground font-bold leading-snug text-balance">{title}</h3>
          {hasText(meta) && (
            <p className="mt-1 text-xs text-primary-foreground/80 line-clamp-2">{meta}</p>
          )}
        </div>
      </div>
    </Link>
  );
}

export default function SpotlightGallery({ apps, books }) {
  const items = toItems(apps, books);
  if (!items.length) return null;

  return (
    <section id="spotlight" className="bg-secondary/40 border-y border-border scroll-mt-24">
      <div className="container-pad mx-auto max-w-pad py-16 md:py-20">
        <div className="flex flex-wrap items-end justify-between gap-4 mb-10">
          <div className="max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-primary">
              Family favourites
            </p>
            <h2 className="mt-2 text-3xl md:text-4xl font-extrabold text-foreground text-balance">
              Safety apps &amp; stories families love
            </h2>
            <p className="mt-2 text-muted-foreground">
              The safety tools and picture books parents reach for most, side by side in one place.
            </p>
          </div>
          <div className="flex flex-wrap gap-5 text-sm font-semibold">
            <Link
              to="/apps"
              className="group inline-flex items-center gap-1.5 text-primary hover:text-accent transition-colors"
            >
              All apps
              <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
            </Link>
            <Link
              to="/books"
              className="group inline-flex items-center gap-1.5 text-primary hover:text-accent transition-colors"
            >
              All books
              <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 md:gap-6">
          {items.map((item) => (
            <SpotlightTile key={`${item.kind}-${item.record.id}`} kind={item.kind} record={item.record} />
          ))}
        </div>
      </div>
    </section>
  );
}