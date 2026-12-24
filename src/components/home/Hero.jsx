import React from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Star, Sparkles } from "lucide-react";
import { hasText } from "@/lib/homeUtils";
import { showCount } from "@/lib/catalogCounts";
import HeroBookSlideshow from "@/components/home/HeroBookSlideshow";
import LibraryCountStrip from "@/components/home/LibraryCountStrip";
import BookCountNote from "@/components/shared/BookCountNote";
import PlainTerm from "@/components/shared/PlainTerm";
import useAuthorCredit from "@/hooks/useAuthorCredit";
import { promoPassActive } from "@/lib/promoPass";

const DEFAULT_HEADLINE =
  "Read, read along stories, chapter books, printables, coloring activity books, digital packs, and safety tools for ages 3 and up.";
// Each named phrase has its own vivid color. All eight stay at or above 4.5:1
// on the cream page background #FAF9F5. Connecting words stay the dark headline neutral.
const HEADLINE_PHRASES = [
  { text: "coloring activity books", className: "text-[#7C3AED]" },
  { text: "read along stories", className: "text-[#C2410C]" },
  { text: "ages 3 and up", className: "text-[#A16207]" },
  { text: "chapter books", className: "text-[#E10600]" },
  { text: "digital packs", className: "text-[#1D4ED8]" },
  { text: "safety tools", className: "text-[#4D7C0F]" },
  { text: "printables", className: "text-[#BE185D]" },
  { text: "Read", className: "text-[#0F766E]" },
];
// The live SiteSetting still stores the previous 3–12 headline. That stored
// line is the homepage age-range text this page now replaces.
const PREVIOUS_HEADLINES = new Set([
  "Read-along stories, printables and safety tools for ages 3–12",
  "Read-along stories, printables and safety tools for ages 3-12",
]);

function homepageHeadline(stored) {
  const value = hasText(stored) ? String(stored).trim() : "";
  if (!value || PREVIOUS_HEADLINES.has(value)) return DEFAULT_HEADLINE;
  return value;
}

const DEFAULT_EYEBROW = "For ages 3 and up";
// The live SiteSetting still stores the previous 3–12 eyebrow above the headline.
const PREVIOUS_EYEBROWS = new Set(["For ages 3 to 12", "For ages 3–12", "For ages 3-12"]);

function homepageEyebrow(stored) {
  const value = hasText(stored) ? String(stored).trim() : "";
  if (!value || PREVIOUS_EYEBROWS.has(value)) return DEFAULT_EYEBROW;
  return value;
}

function renderHeadline(headline) {
  if (!hasText(headline)) return <span className="text-muted-foreground/40">—</span>;
  const source = String(headline);
  const pattern = new RegExp(
    `(${[...HEADLINE_PHRASES]
      .sort((a, b) => b.text.length - a.text.length)
      .map((phrase) => phrase.text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
      .join("|")})`,
    "g",
  );
  return source.split(pattern).map((part, index) => {
    const phrase = HEADLINE_PHRASES.find((item) => item.text === part);
    if (!phrase) return <React.Fragment key={index}>{part}</React.Fragment>;
    return (
      <span key={index} className={phrase.className}>
        {part}
      </span>
    );
  });
}

// The top of the home page: one promise, one subhead counted live from the
// catalogue, two buttons, and one true trust line. The image is a real book
// from the library — a free title when one exists, so "Start reading free"
// actually opens something a parent can read without paying.
export default function Hero({
  setting,
  counts = null,
  freeBook = null,
  rating = null,
  books = [],
}) {
  const s = setting || {};
  const eyebrow = homepageEyebrow(s.heroEyebrow);
  const hasRealRating = !!rating && rating.count > 0;
  // The credit names the authors the published catalogue actually credits.
  const authorCredit = useAuthorCredit();

  // "Start reading free" opens one free read-along title, and falls back to the
  // library when the catalogue holds no free book.
  const startTo = freeBook ? `/books/${freeBook.slug || freeBook.id}` : "/books";

  // The same category-defined story total the shelf link and stat strip use.
  const storyCount = showCount(counts?.stories);
  const subText = `${
    storyCount ? `${storyCount} original illustrated stories ` : "Original illustrated stories "
  }your child can read, plus printable activities and family safety guides.`;

  return (
    <section id="top" className="container-pad mx-auto max-w-pad lg:max-w-[1600px] pt-12 md:pt-20 lg:pt-6 pb-16 md:pb-24 lg:pb-8">
      <div className="grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] gap-10 lg:gap-14 items-center">
        {/* Left: the promise */}
        <div className="animate-fade-up">
          {/* Top-left of the page: what the library actually holds, above the
              read-along promise it leads with. */}
          <LibraryCountStrip counts={counts} />
          <BookCountNote counts={counts} className="mt-3" />
          {hasText(eyebrow) && (
            <span className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-primary/10 text-primary text-sm font-semibold mb-6">
              <Sparkles className="w-4 h-4" />
              {eyebrow}
            </span>
          )}

          <h1 className="text-3xl md:text-4xl xl:text-5xl font-extrabold leading-[1.05] text-foreground text-balance">
            {renderHeadline(homepageHeadline(s.heroHeadline))}
          </h1>

          <p className="mt-6 text-lg text-muted-foreground max-w-xl leading-relaxed">{subText}</p>
          <PlainTerm term="read-along" className="mt-2 max-w-xl" />

          {/* One primary action, one quiet way to browse: the trial is a line of
              text under them, never a third button competing for the tap. */}
          <div className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-3">
            <Link
              to={startTo}
              className="inline-flex items-center gap-2 px-6 py-3.5 rounded-2xl bg-primary text-primary-foreground font-semibold soft-shadow hover:bg-primary/90 transition-colors"
            >
              Start Reading Free Sample
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              to="/books#browse-by-age"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary underline underline-offset-4 hover:text-accent"
            >
              Browse by age
            </Link>
          </div>

          {/* A browser that already holds the free week is told it is open, not
              asked to redeem it again. */}
          <p className="mt-4 max-w-xl text-sm text-muted-foreground">
            {promoPassActive() ? (
              <>
                Your free week is unlocked. Every read-along is open to you.{" "}
                <Link to="/read" className="font-semibold text-primary underline underline-offset-2">
                  Start reading
                </Link>
              </>
            ) : (
              <>
                7 days of every read-along free. No card needed. After 7 days you stay on the free books
                unless you choose a plan.{" "}
                <Link
                  to="/redeem?code=READFREE7"
                  className="font-semibold text-primary underline underline-offset-2"
                >
                  Redeem your code
                </Link>
              </>
            )}
          </p>

          <p className="mt-5 text-sm text-muted-foreground">
            {authorCredit ? `Original stories by ${authorCredit}` : "Original stories"} · No ads in our
            stories · Read on any device
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            Works in any web browser on phone, tablet and computer.
          </p>
        </div>

        {/* Right: one real book from the library */}
        <div className="relative animate-fade-up" style={{ animationDelay: "0.1s" }}>
          {hasRealRating && (
            <div className="mb-3 inline-flex items-center gap-2 rounded-full bg-card border border-border px-3.5 py-1.5 text-sm font-semibold text-foreground soft-shadow">
              <Star className="w-4 h-4 text-accent fill-current" />
              {Number(rating.average).toFixed(1)}
              <span className="font-normal text-muted-foreground">
                from {rating.count} reader {rating.count === 1 ? "review" : "reviews"}
              </span>
            </div>
          )}

          {/* One featured title at a time, changing every six seconds. */}
          <HeroBookSlideshow books={books} />
        </div>
      </div>
    </section>
  );
}