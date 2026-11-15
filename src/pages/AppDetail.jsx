import React, { useEffect, useState } from "react";
import { useParams, Link, useLocation, useNavigate } from "react-router-dom";
import { ChevronRight, ArrowLeft, Smartphone } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import PageShell from "@/components/layout/PageShell";
import PageLoader from "@/components/layout/PageLoader";
import { Image } from "@/components/ui/image";
import { hasText } from "@/lib/homeUtils";
import ReviewSection from "@/components/reviews/ReviewSection";
import RatingBadge from "@/components/reviews/RatingBadge";
import DetailSections from "@/components/shared/DetailSections";
import RelatedItems from "@/components/shared/RelatedItems";
import ShareButtons from "@/components/shared/ShareButtons";
import TagChips from "@/components/shared/TagChips";
import AppWaitlistForm from "@/components/apps/AppWaitlistForm";
import AppFactsPanel from "@/components/apps/AppFactsPanel";
import AppMembershipNote from "@/components/apps/AppMembershipNote";
import AppCtaLink from "@/components/apps/AppCtaLink";
import { appCta, appStatusLabel } from "@/lib/appPricing";
import useVisitorCurrency from "@/hooks/useVisitorCurrency";
import { applySeo } from "@/lib/seo";
import { appSlug, looksLikeRecordId } from "@/lib/addressSlugs";

export default function AppDetail() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const { hash } = useLocation();
  const { setting, loading: settingLoading } = useSiteSetting();
  const [app, setApp] = useState(null);
  const [status, setStatus] = useState("loading");

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setStatus("loading");
      try {
        // /apps/{name-slug} is the app's named address. An old /Apps/{record id}
        // link resolves the record and is then replaced by the named address, so
        // one app never has two addresses in search results.
        let a = null;
        if (looksLikeRecordId(slug)) {
          a = await base44.entities.App.get(slug).catch(() => null);
        } else {
          const rows = await base44.entities.App.filter(
            { isPublished: true },
            "sortOrder",
            100
          ).catch(() => []);
          a = (rows || []).find((row) => appSlug(row) === slug) || null;
        }
        if (cancelled) return;
        if (!a || !a.isPublished) {
          setStatus("notfound");
          return;
        }
        const namedAddress = appSlug(a) || a.id;
        if (namedAddress !== slug) {
          navigate(`/apps/${namedAddress}`, { replace: true });
          return;
        }
        setApp(a);
        setStatus("found");
      } catch {
        if (!cancelled) setStatus("notfound");
      }
    })();
    return () => {
      cancelled = true;
      };
      }, [slug, navigate]);

  // Each app gets its own title and description for search results.
  useEffect(() => {
    if (status !== "found" || !app) return;
    applySeo({
      title: app.name,
      description: app.tagline || app.description,
      image: app.imageUrl,
      path: `/apps/${appSlug(app) || app.id}`,
    });
  }, [status, app]);

  // A "Join the waitlist" button elsewhere on the site links to this page with
  // #waitlist. The form renders after the record loads, so the scroll waits for it.
  useEffect(() => {
    if (status !== "found" || hash !== "#waitlist") return;
    const timer = window.setTimeout(() => {
      document.getElementById("waitlist")?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 60);
    return () => window.clearTimeout(timer);
  }, [status, hash]);

  const currency = useVisitorCurrency();
  const priceStatus = appStatusLabel(app, currency);

  if (settingLoading || status === "loading") return <PageLoader />;

  return (
    <PageShell setting={setting}>
      <article className="container-pad mx-auto max-w-pad py-10">
        <nav className="flex items-center gap-1.5 text-sm text-muted-foreground mb-6">
          <Link to="/" className="hover:text-primary">Home</Link>
          <ChevronRight className="w-3.5 h-3.5" />
          <Link to="/apps" className="hover:text-primary">Apps</Link>
          <ChevronRight className="w-3.5 h-3.5" />
          <span className="text-foreground font-medium truncate max-w-[200px]">{app?.name}</span>
        </nav>

        {status === "notfound" || !app ? (
          <div className="rounded-2xl border border-dashed border-border bg-muted/40 p-12 text-center">
            <h1 className="text-2xl font-extrabold text-foreground">App not found</h1>
            <Link to="/apps" className="mt-4 inline-flex items-center gap-1.5 text-primary font-semibold">
              <ArrowLeft className="w-4 h-4" /> Back to apps
            </Link>
          </div>
        ) : (
          <div className="max-w-4xl mx-auto">
            <div className="grid md:grid-cols-[280px_1fr] gap-8">
              <div className="rounded-2xl overflow-hidden bg-muted soft-shadow h-44 md:h-56">
                {app.imageUrl ? (
                  <Image src={app.imageUrl} alt={`${app.name} preview`} className="w-full h-full object-cover" fittingType="fill" />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-muted-foreground/40">
                    <Smartphone className="w-12 h-12" strokeWidth={1.5} />
                  </div>
                )}
              </div>
              <div>
                <h1 className="text-3xl md:text-4xl font-extrabold text-foreground leading-tight">{app.name}</h1>
                {hasText(app.tagline) && <p className="mt-2 text-lg text-muted-foreground">{app.tagline}</p>}
                <div className="mt-2"><RatingBadge targetType="App" targetId={app.id} /></div>
                <div className="mt-5 flex flex-wrap items-center gap-4">
                  {hasText(priceStatus) && (
                    <span className="text-2xl font-extrabold text-primary">{priceStatus}</span>
                  )}
                  <AppCtaLink
                    app={app}
                    className="px-5 py-3 rounded-xl bg-primary text-primary-foreground font-semibold hover:bg-primary/90 transition-colors"
                  >
                    {appCta(app).label}
                  </AppCtaLink>
                </div>
                {hasText(app.description) && (
                  <p className="mt-6 text-foreground/80 leading-relaxed whitespace-pre-wrap">{app.description}</p>
                )}
                <AppMembershipNote className="mt-5" />
                {hasText(app.themes) && (
                  <div className="mt-5">
                    <TagChips themes={app.themes} catalogRoute="/Catalog/Apps" />
                  </div>
                )}
              </div>
            </div>

            <AppFactsPanel app={app} />

            <div id="waitlist" className="mt-8 scroll-mt-24">
              <AppWaitlistForm app={app} />
            </div>

            <div className="mt-6">
              <ShareButtons title={app.name} />
            </div>

            <DetailSections storyText={app.storyText} specs={app.specs} galleryImages={app.galleryImages} />
            <ReviewSection targetType="App" targetId={app.id} />

            <RelatedItems entityName="App" category={app.category} currentId={app.id} />

            <div className="mt-10">
              <Link to="/apps" className="inline-flex items-center gap-1.5 text-primary font-semibold">
                <ArrowLeft className="w-4 h-4" /> Back to all apps
              </Link>
            </div>
          </div>
        )}
      </article>
    </PageShell>
  );
}