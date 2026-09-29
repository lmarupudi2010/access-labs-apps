import React, { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { ChevronRight, ArrowLeft, FileText, Download } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import PageShell from "@/components/layout/PageShell";
import PageLoader from "@/components/layout/PageLoader";
import { Image } from "@/components/ui/image";
import { hasText } from "@/lib/homeUtils";
import RelatedItems from "@/components/shared/RelatedItems";
import ShareButtons from "@/components/shared/ShareButtons";
import ReviewSection from "@/components/reviews/ReviewSection";
import RatingBadge from "@/components/reviews/RatingBadge";
import TagChips from "@/components/shared/TagChips";
import DetailSections from "@/components/shared/DetailSections";
import { recordView } from "@/lib/recommendations";

export default function PrintableDetail() {
  const { id } = useParams();
  const { setting, loading: settingLoading } = useSiteSetting();
  const [printable, setPrintable] = useState(null);
  const [status, setStatus] = useState("loading");

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setStatus("loading");
      try {
        const p = await base44.entities.Printable.get(id);
        if (cancelled) return;
        if (!p || !p.isPublished) {
          setStatus("notfound");
          return;
        }
        setPrintable(p);
        setStatus("found");
        recordView("Printable", p.id, p.themes);
        try {
          base44.analytics?.track({
            eventName: "printable_view",
            properties: { printable_id: p.id, title: p.title, category: p.category || "" },
          });
        } catch {}
      } catch {
        if (!cancelled) setStatus("notfound");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [id]);

  if (settingLoading || status === "loading") return <PageLoader />;

  return (
    <PageShell setting={setting}>
      <article className="container-pad mx-auto max-w-pad py-10">
        <nav className="flex items-center gap-1.5 text-sm text-muted-foreground mb-6">
          <Link to="/" className="hover:text-primary">Home</Link>
          <ChevronRight className="w-3.5 h-3.5" />
          <Link to="/Catalog/Printables" className="hover:text-primary">Free Printables</Link>
          <ChevronRight className="w-3.5 h-3.5" />
          <span className="text-foreground font-medium truncate max-w-[200px]">{printable?.title}</span>
        </nav>

        {status === "notfound" || !printable ? (
          <div className="rounded-2xl border border-dashed border-border bg-muted/40 p-12 text-center">
            <h1 className="text-2xl font-extrabold text-foreground">Printable not found</h1>
            <Link to="/Catalog/Printables" className="mt-4 inline-flex items-center gap-1.5 text-primary font-semibold">
              <ArrowLeft className="w-4 h-4" /> Back to printables
            </Link>
          </div>
        ) : (
          <div className="max-w-4xl mx-auto">
            <div className="grid md:grid-cols-[280px_1fr] gap-8">
              <div className="rounded-2xl overflow-hidden bg-muted soft-shadow h-80 md:h-96">
                {printable.imageUrl ? (
                  <Image src={printable.imageUrl} alt={printable.title} className="w-full h-full object-cover" fittingType="fill" />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-muted-foreground/40">
                    <FileText className="w-12 h-12" strokeWidth={1.5} />
                  </div>
                )}
              </div>
              <div>
                {hasText(printable.category) && (
                  <span className="inline-block px-3 py-1 rounded-full text-xs font-bold bg-primary/10 text-primary">
                    {printable.category}
                  </span>
                )}
                <h1 className="mt-4 text-3xl md:text-4xl font-extrabold text-foreground leading-tight">{printable.title}</h1>
                <div className="mt-2"><RatingBadge targetType="Printable" targetId={printable.id} /></div>
                <div className="mt-4 flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted-foreground">
                  {hasText(printable.ageRange) && <span>Recommended ages: {printable.ageRange}</span>}
                  <span>Price: Free</span>
                </div>
                <div className="mt-6 flex items-center gap-4">
                  <span className="text-2xl font-extrabold text-primary">Free</span>
                  {hasText(printable.downloadUrl) ? (
                    <a
                      href={printable.downloadUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => {
                        try {
                          base44.analytics?.track({
                            eventName: "printable_download",
                            properties: { printable_id: printable.id, title: printable.title, category: printable.category || "" },
                          });
                        } catch {}
                      }}
                      className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-primary text-primary-foreground font-semibold hover:bg-primary/90 transition-colors"
                    >
                      <Download className="w-4 h-4" /> Download
                    </a>
                  ) : (
                    <span className="px-5 py-3 rounded-xl bg-muted text-muted-foreground font-semibold cursor-not-allowed">
                      Coming soon
                    </span>
                  )}
                </div>
                {hasText(printable.description) && (
                  <p className="mt-6 text-foreground/80 leading-relaxed whitespace-pre-wrap">{printable.description}</p>
                )}
                {hasText(printable.themes) && (
                  <div className="mt-5">
                    <TagChips themes={printable.themes} catalogRoute="/Catalog/Printables" />
                  </div>
                )}
              </div>
            </div>

            <div className="mt-8">
              <ShareButtons title={printable.title} />
            </div>

            <DetailSections galleryImages={printable.galleryImages} />

            <ReviewSection targetType="Printable" targetId={printable.id} />

            <RelatedItems entityName="Printable" category={printable.category} currentId={printable.id} />

            <div className="mt-10">
              <Link to="/Catalog/Printables" className="inline-flex items-center gap-1.5 text-primary font-semibold">
                <ArrowLeft className="w-4 h-4" /> Back to all printables
              </Link>
            </div>
          </div>
        )}
      </article>
    </PageShell>
  );
}