import React, { useEffect, useState } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import { ChevronRight, ArrowLeft, FileText, Download, Pencil } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import PageShell from "@/components/layout/PageShell";
import PageLoader from "@/components/layout/PageLoader";
import { Image } from "@/components/ui/image";
import BookTile from "@/components/books/BookTile";
import RelatedItems from "@/components/shared/RelatedItems";
import ShareButtons from "@/components/shared/ShareButtons";
import ReviewSection from "@/components/reviews/ReviewSection";
import PrintableFeedbackForm from "@/components/printables/PrintableFeedbackForm";
import RateInvite from "@/components/reviews/RateInvite";
import RatingBadge from "@/components/reviews/RatingBadge";
import TagChips from "@/components/shared/TagChips";
import DetailSections from "@/components/shared/DetailSections";
import WeeklyPrintableGate from "@/components/printables/WeeklyPrintableGate";
import { printableAgeLabel, skillLabel } from "@/lib/printableFilters";
import { categoryLabel } from "@/lib/categoryLabels";
import { isCompleteBookOrStoryFile } from "@/lib/freePrintableColumns";
import { tabForPrintable } from "@/lib/printTabs";
import { isPrintableType } from "@/lib/bookType";
import NutritionDisclaimer from "@/components/nutrition/NutritionDisclaimer";
import { isFillable } from "@/lib/printableFill";
import { applySeo } from "@/lib/seo";
import { looksLikeRecordId } from "@/lib/addressSlugs";
import { resolveImage } from "@/lib/recordImage";
import { loadPrintableCovers } from "@/lib/printableCovers";
import { hasText } from "@/lib/homeUtils";
import { sanitizeHtml } from "@/lib/sanitize";
import { recordView } from "@/lib/recommendations";
import { publicDownloadUrl } from "@/lib/downloadUrl";
import PrintablePdfActions from "@/components/printables/PrintablePdfActions";
import DrawBookQr from "@/components/books/DrawBookQr";

// Printable detail page. Downloads are counted server-side by
// recordPrintableDownload; every item downloads without an email address
// except the ones flagged is_weekly_free or email_gated, which show the
// newsletter gate and only download once the address is subscribed.
export default function PrintableDetail() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const { setting, loading: settingLoading } = useSiteSetting();
  const [printable, setPrintable] = useState(null);
  // The sheet's own picture, or the cover of the book it belongs to.
  const [cover, setCover] = useState(null);
  const [status, setStatus] = useState("loading");
  const [downloading, setDownloading] = useState(false);
  const [downloaded, setDownloaded] = useState(false);
  const [downloadError, setDownloadError] = useState("");
  const [unlockedEmail, setUnlockedEmail] = useState("");

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setStatus("loading");
      try {
        // The named address is /printables/{slug}. The record id still resolves,
        // and is then replaced by the named address, so a sheet never has two
        // addresses in search results.
        let p = null;
        if (!looksLikeRecordId(slug)) {
          const rows = await base44.entities.Printable.filter({ slug }, null, 1).catch(() => []);
          p = rows && rows[0] ? rows[0] : null;
        }
        if (!p) p = await base44.entities.Printable.get(slug).catch(() => null);
        if (cancelled) return;
        if (!p || !p.isPublished) {
          setStatus("notfound");
          return;
        }
        // A complete book or classroom reader is the story, not a printable.
        // Send the old printables address to the book, or back to All.
        if (isCompleteBookOrStoryFile(p)) {
          const related = p.related_book
            ? await base44.entities.Book.get(p.related_book).catch(() => null)
            : null;
          if (!cancelled && related?.slug && related.isPublished !== false) {
            navigate(`/books/${related.slug}`, { replace: true });
            return;
          }
          if (!cancelled) navigate("/storybook-printables", { replace: true });
          return;
        }
        const namedAddress = p.slug || p.id;
        if (namedAddress !== slug) {
          navigate(`/printables/${namedAddress}`, { replace: true });
          return;
        }
        setPrintable(p);
        setStatus("found");
        recordView("Printable", p.id, p.themes);
        loadPrintableCovers([p])
          .then((map) => {
            if (!cancelled) setCover(map.get(p.id) || null);
          })
          .catch(() => {});
        applySeo({
          // The kind of sheet the page really is, so the title says what a
          // searcher gets rather than repeating the bare name.
          title: `${p.title} \u2014 free ${(p.category || "printable").toLowerCase()}`,
          description:
            p.description ||
            `A free ${(p.category || "printable").toLowerCase()} from Access Labs Apps, ready to print at home.`,
          image: resolveImage(p),
          path: `/printables/${p.slug || p.id}`,
          type: "article",
          jsonLd: {
            "@context": "https://schema.org",
            "@type": "CreativeWork",
            name: p.title,
            description: p.description || undefined,
            image: resolveImage(p) || undefined,
            isAccessibleForFree: true,
            publisher: { "@type": "Organization", name: "Access Labs Apps" },
          },
        });
      } catch {
        if (!cancelled) setStatus("notfound");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [slug, navigate]);

  const handleDownload = async () => {
    setDownloading(true);
    setDownloadError("");
    try {
      const res = await base44.functions.invoke("recordPrintableDownload", {
        printableId: printable.id,
        email: unlockedEmail || undefined,
      });
      const data = res.data || {};
      if (data.error === "email_required") {
        setDownloadError("email_required");
        return;
      }
      if (data.error === "rate_limited") {
        setDownloadError("Too many downloads from here just now — please try again a little later.");
        return;
      }
      if (!data.url) {
        setDownloadError("We couldn't prepare that file. Please try again in a moment.");
        return;
      }
      setPrintable((prev) => (prev ? { ...prev, download_count: data.download_count } : prev));
      try {
        base44.analytics?.track({
          eventName: "printable_download",
          properties: { printable_id: printable.id, title: printable.title, category: printable.category || "" },
        });
      } catch {}
      setDownloaded(true);
      window.open(publicDownloadUrl(data.url), "_blank", "noopener");
    } catch {
      setDownloadError("We couldn't prepare that file. Please try again in a moment.");
    } finally {
      setDownloading(false);
    }
  };

  if (settingLoading || status === "loading") return <PageLoader />;

  const section = (printable && tabForPrintable(printable)) || {
    label: "Free Printables",
    to: "/free-printables",
  };
  const hasFile = hasText(printable?.downloadUrl);
  const hasDietitianContent =
    hasText(printable?.recommended_diet) ||
    hasText(printable?.nutritional_values) ||
    hasText(printable?.nutritional_benefits);
  // Both gates are the same gate: the week's free sheet and any sheet flagged
  // email_gated are handed over only to a subscribed address.
  const needsEmailGate = !!(printable?.is_weekly_free || printable?.email_gated);
  const needsSignup = needsEmailGate && !unlockedEmail;
  const downloadCount = Number(printable?.download_count || 0);

  return (
    <PageShell setting={setting}>
      <article className="container-pad mx-auto max-w-pad py-10">
        <nav className="flex items-center gap-1.5 text-sm text-muted-foreground mb-6">
          <Link to="/" className="hover:text-primary">Home</Link>
          <ChevronRight className="w-3.5 h-3.5" />
          <Link to={section.to} className="hover:text-primary">{section.label}</Link>
          <ChevronRight className="w-3.5 h-3.5" />
          <span className="text-foreground font-medium truncate max-w-[200px]">{printable?.title}</span>
        </nav>

        {status === "notfound" || !printable ? (
          <div className="rounded-2xl border border-dashed border-border bg-muted/40 p-12 text-center">
            <h1 className="text-2xl font-extrabold text-foreground">Printable not found</h1>
            <Link to="/free-printables" className="mt-4 inline-flex items-center gap-1.5 text-primary font-semibold">
              <ArrowLeft className="w-4 h-4" /> Back to printables
            </Link>
          </div>
        ) : (
          <div className="max-w-4xl mx-auto">
            <div className="grid md:grid-cols-[280px_1fr] gap-8">
              <div className="rounded-2xl overflow-hidden bg-muted soft-shadow h-80 md:h-96">
                {resolveImage(printable) || cover ? (
                  <Image
                    src={resolveImage(printable) || cover}
                    alt={`${printable.title} preview`}
                    className="w-full h-full object-cover"
                    fittingType="fill"
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center gap-3 bg-gradient-to-br from-primary/10 via-accent/10 to-primary/5 p-6 text-center">
                    <FileText className="w-12 h-12 text-primary/40" strokeWidth={1.5} />
                    <span className="text-sm font-semibold text-foreground/60">{printable.title}</span>
                  </div>
                )}
              </div>
              <div>
                {hasText(printable.category) && (
                  <span className="inline-block px-3 py-1 rounded-full text-xs font-bold bg-primary/10 text-primary">
                    {categoryLabel(printable.category)}
                  </span>
                )}
                {printable.is_weekly_free && (
                  <span className="ml-2 inline-block px-3 py-1 rounded-full text-xs font-bold bg-coral/10 text-coral">
                    This week's free printable
                  </span>
                )}
                <h1 className="mt-4 font-display text-3xl md:text-4xl font-extrabold text-foreground leading-tight">
                  {printable.title}
                </h1>
                <div className="mt-2"><RatingBadge targetType="Printable" targetId={printable.id} /></div>
                <div className="mt-4 flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted-foreground">
                  {hasText(printableAgeLabel(printable)) && (
                    <span>Recommended {printableAgeLabel(printable)}</span>
                  )}
                  {hasText(printable.skill) && <span>Practises: {skillLabel(printable.skill)}</span>}
                  <span>Price: Free</span>
                </div>

                <div className="mt-6 flex flex-wrap items-center gap-4">
                  <span className="text-2xl font-extrabold text-primary">Free</span>
                  {!needsSignup && hasFile && (
                    <button
                      type="button"
                      onClick={handleDownload}
                      disabled={downloading}
                      className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-coral text-coral-foreground font-semibold hover:bg-coral/90 disabled:opacity-60 transition-colors"
                    >
                      <Download className="w-4 h-4" /> {downloading ? "Preparing…" : "Download"}
                    </button>
                  )}
                  {!needsSignup && hasFile && <PrintablePdfActions printable={printable} />}
                  {!needsSignup && !hasFile && !hasDietitianContent && (
                    <span className="px-5 py-3 rounded-xl bg-muted text-muted-foreground font-semibold cursor-not-allowed">
                      Coming soon
                    </span>
                  )}
                  {isFillable(printable) && (
                    <Link
                      to={`/fill-printable/${printable.id}?kind=printable`}
                      className="inline-flex items-center gap-2 px-5 py-3 rounded-xl border border-primary/30 text-primary font-semibold hover:bg-primary/10 transition-colors"
                    >
                      <Pencil className="w-4 h-4" /> Fill online
                    </Link>
                  )}
                </div>

                {downloadError === "email_required" && (
                  <p className="mt-3 text-sm text-muted-foreground">
                    This one is for newsletter families — add your email below and it's yours straight away.
                  </p>
                )}
                {downloadError && downloadError !== "email_required" && (
                  <p className="mt-3 text-sm text-destructive">{downloadError}</p>
                )}

                {!printable.is_weekly_free && downloadCount > 0 && (
                  <p className="mt-3 text-xs font-semibold text-muted-foreground">
                    Downloaded {downloadCount} {downloadCount === 1 ? "time" : "times"}
                  </p>
                )}

                {downloaded && (
                  <div className="mt-4 rounded-xl border border-border bg-muted/40 px-4 py-3">
                    <p className="text-sm text-foreground/80">
                      Hope it's useful! Tell other families how it went.
                    </p>
                    <RateInvite label="Rate this printable" className="mt-1" />
                  </div>
                )}

                {needsEmailGate && (
                  <div className="mt-6">
                    <WeeklyPrintableGate
                      onUnlocked={(email) => setUnlockedEmail(email)}
                      heading={
                        printable.is_weekly_free ? undefined : "Get this printable by email"
                      }
                      consentLabel={
                        printable.is_weekly_free
                          ? undefined
                          : "Yes, email me this printable and other free printables. I can unsubscribe at any time."
                      }
                      unlockedNode={
                        printable.is_weekly_free ? undefined : (
                          <button
                            type="button"
                            onClick={handleDownload}
                            disabled={downloading}
                            className="mt-4 inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-coral text-coral-foreground font-semibold hover:bg-coral/90 disabled:opacity-60 transition-colors"
                          >
                            <Download className="w-4 h-4" />{" "}
                            {downloading ? "Preparing…" : "Download the printable"}
                          </button>
                        )
                      }
                    />
                  </div>
                )}

                <DrawBookQr printable={printable} />

                {hasText(printable.description) && (
                  <p className="mt-6 text-foreground/80 leading-relaxed whitespace-pre-wrap">{printable.description}</p>
                )}
                {hasText(printable.themes) && (
                  <div className="mt-5">
                    <TagChips themes={printable.themes} catalogRoute={section.to} />
                  </div>
                )}
              </div>
              </div>

              {hasText(printable.recommended_diet) || hasText(printable.nutritional_values) || hasText(printable.nutritional_benefits) ? (
                <DietitianAdviceSections printable={printable} />
              ) : null}

              <div className="mt-8">
                <ShareButtons title={printable.title} />
              </div>

            {hasText(printable.related_book) && <RelatedPrintableBook bookId={printable.related_book} />}

            <DetailSections galleryImages={printable.galleryImages} />

            <ReviewSection targetType="Printable" targetId={printable.id} />

            <PrintableFeedbackForm
              printableType="Printable"
              printableId={printable.id}
              printableTitle={printable.title}
            />

            <RelatedItems entityName="Printable" category={printable.category} currentId={printable.id} />

            <div className="mt-10">
              <Link to={section.to} className="inline-flex items-center gap-1.5 text-primary font-semibold">
                <ArrowLeft className="w-4 h-4" /> Back to {section.label}
              </Link>
            </div>
          </div>
        )}
      </article>
    </PageShell>
  );
}

// Dietitian advice blocks (recommended diet, nutritional values, benefits)
// shown only on Dietitian Advice printables. Rich fields are admin-authored.
function DietitianAdviceSections({ printable }) {
  const blocks = [
    { title: "What diet is recommended", body: printable.recommended_diet },
    { title: "Nutritional values", body: printable.nutritional_values },
    { title: "Why these nutrients matter", body: printable.nutritional_benefits },
  ].filter((b) => hasText(b.body));
  if (blocks.length === 0) return null;
  return (
    <section className="mt-10 rounded-2xl border border-border bg-secondary/40 p-6 md:p-8">
      {hasText(printable.diet_name) && (
        <p className="text-sm font-bold text-accent uppercase tracking-wide">{printable.diet_name}</p>
      )}
      <h2 className="mt-1 font-display text-2xl font-extrabold text-foreground">Nutrition guidance</h2>
      <NutritionDisclaimer className="mt-2 text-sm text-muted-foreground" />
      <div className="mt-5 space-y-6">
        {blocks.map((b) => (
          <div key={b.title}>
            <h3 className="font-bold text-foreground text-lg">{b.title}</h3>
            <div className="mt-2 rich-body" dangerouslySetInnerHTML={{ __html: sanitizeHtml(b.body) }} />
          </div>
        ))}
      </div>
    </section>
  );
}

// The book this printable pairs with, when one is linked.
function RelatedPrintableBook({ bookId }) {
  const [book, setBook] = useState(null);
  useEffect(() => {
    let cancelled = false;
    base44.entities.Book.get(bookId)
      .then((b) => {
        if (!cancelled && b && b.isPublished && isPrintableType(b)) setBook(b);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [bookId]);
  if (!book) return null;
  return (
    <section className="mt-12">
      <h2 className="font-display text-2xl font-extrabold text-foreground mb-5">Goes with this story</h2>
      <div className="max-w-sm">
        <BookTile book={book} />
      </div>
    </section>
  );
}