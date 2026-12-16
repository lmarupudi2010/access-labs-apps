import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ChevronRight, Download, FileText } from "lucide-react";
import ProtectedPdfPreview from "@/components/downloads/ProtectedPdfPreview";
import ProtectedDownloadButton from "@/components/downloads/ProtectedDownloadButton";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import PageShell from "@/components/layout/PageShell";
import PageLoader from "@/components/layout/PageLoader";
import LoadError from "@/components/shared/LoadError";
import RecordImage from "@/components/shared/RecordImage";
import { loadPublished } from "@/lib/categoryBrowse";
import { isActivityPackProduct, isFreeProduct } from "@/lib/digitalProducts";
import { hasText } from "@/lib/homeUtils";
import { isAmazingMeFreePrintable } from "@/lib/printTabs";
import { useDownloadableIds } from "@/lib/protectedDownloads";
import { loadPrintableCovers } from "@/lib/printableCovers";
import { resolveImage } from "@/lib/recordImage";
import DigitalBuyButton from "@/components/shared/DigitalBuyButton";
import PrintSectionTabs from "@/components/printables/PrintSectionTabs";

const ACTION =
  "inline-flex min-h-11 items-center gap-1.5 rounded-full border border-border bg-background px-3 py-1.5 text-xs font-semibold text-primary hover:border-primary/40";

// Activity packs from the printables shelf and the digital catalogue, with a
// cover, a title, and a way to open the file. Opening or downloading goes
// through the server: the whole file for an entitled visitor, sample pages for
// everyone else.
export default function ActivityPacks() {
  const { setting, loading: settingLoading } = useSiteSetting();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [openId, setOpenId] = useState("");
  const printableFiles = useDownloadableIds("printable");
  const productFiles = useDownloadableIds("digital");
  const hasFile = (item) =>
    Boolean((item.kind === "digital" ? productFiles : printableFiles)?.has(String(item.recordId)));

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setFailed(false);
    (async () => {
      try {
        const [printables, products] = await Promise.all([
          loadPublished("Printable"),
          loadPublished("DigitalProduct"),
        ]);
        // Amazing Me volumes are free printable samples; Free Samples owns them.
        const sheets = printables.filter(
          (row) =>
            String(row?.category || "").trim().toLowerCase() === "activity packs" &&
            hasText(row?.title) &&
            !isAmazingMeFreePrintable(row)
        );
        const covers = await loadPrintableCovers(sheets);
        const fromPrintables = sheets.map((row) => ({
          id: `printable:${row.id}`,
          title: row.title,
          to: `/printables/${row.slug || row.id}`,
          cover: covers.get(row.id) || resolveImage(row),
          kind: "printable",
          recordId: row.id,
          paid: false,
          record: row,
        }));
        const fromProducts = products
          .filter((row) => isActivityPackProduct(row) && hasText(row?.title))
          .map((row) => {
            const paid = !isFreeProduct(row);
            return {
              id: `product:${row.id}`,
              title: row.title,
              to: `/catalog/digital/${row.id}`,
              cover: resolveImage(row),
              kind: "digital",
              recordId: row.id,
              paid,
              record: row,
            };
          });
        const combined = [...fromPrintables, ...fromProducts].sort((a, b) => a.title.localeCompare(b.title));
        if (cancelled) return;
        setItems(combined);
        setLoading(false);
      } catch {
        if (cancelled) return;
        setItems([]);
        setFailed(true);
        setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  if (settingLoading) return <PageLoader />;

  return (
    <PageShell
      setting={setting}
      seo={{
        title: "Activity Packs",
        description: "Activity packs with covers and titles. Open one to download the file.",
        path: "/activity-packs",
      }}
    >
      <div className="container-pad mx-auto max-w-pad py-10">
        <nav className="mb-6 flex items-center gap-1.5 text-sm text-muted-foreground">
          <Link to="/" className="hover:text-primary">Home</Link>
          <ChevronRight className="h-3.5 w-3.5" />
          <span className="font-medium text-foreground">Activity Packs</span>
        </nav>
        <h1 className="text-4xl font-extrabold text-foreground md:text-5xl">Activity Packs</h1>
        <p className="mt-2 max-w-2xl text-muted-foreground">
          Every activity pack, with its cover and title. Open one to download the file.
        </p>
        <PrintSectionTabs current="activity-packs" />
        {loading ? (
          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="h-80 animate-pulse rounded-2xl bg-muted" />
            ))}
          </div>
        ) : failed ? (
          <div className="mt-8">
            <LoadError noun="activity packs" onRetry={() => setReloadKey((k) => k + 1)} />
          </div>
        ) : items.length === 0 ? (
          <p className="mt-8 text-muted-foreground">No activity packs are published yet.</p>
        ) : (
          <>
            <p className="mt-6 text-sm text-muted-foreground">
              {items.length} activity pack{items.length === 1 ? "" : "s"}
            </p>
            <div className="mt-5 grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {items.map((item) => (
                <React.Fragment key={item.id}>
                <article className="flex flex-col rounded-2xl border border-border bg-card p-3 soft-shadow">
                  <Link to={item.to} className="block" aria-label={`Open ${item.title}`}>
                    <div className="relative aspect-[3/4] overflow-hidden rounded-[8px] border border-border bg-background">
                      <RecordImage record={item.record} src={item.cover} title={item.title} icon={FileText} fit="contain" />
                    </div>
                    <h2 className="mt-3 break-words font-serif text-lg font-semibold leading-snug text-foreground">
                      {item.title}
                    </h2>
                  </Link>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Link to={item.to} className={ACTION}>
                      <FileText className="h-3.5 w-3.5" /> Open
                    </Link>
                    {item.paid ? (
                      <DigitalBuyButton product={item.record} />
                    ) : (
                      hasFile(item) && (
                        <>
                          <button
                            type="button"
                            onClick={() => setOpenId((current) => (current === item.id ? "" : item.id))}
                            className={ACTION}
                            aria-expanded={openId === item.id}
                          >
                            <FileText className="h-3.5 w-3.5" /> {openId === item.id ? "Hide preview" : "Open on screen"}
                          </button>
                          <ProtectedDownloadButton
                            kind={item.kind}
                            id={item.recordId}
                            title={item.title}
                            icon={<Download className="h-3.5 w-3.5" />}
                            className={`${ACTION} disabled:opacity-60`}
                          />
                        </>
                      )
                    )}
                  </div>
                </article>
                {!item.paid && openId === item.id && hasFile(item) && (
                  <div className="rounded-2xl border border-border bg-card p-4 sm:col-span-2 lg:col-span-3 xl:col-span-4">
                    <h2 className="font-serif text-lg font-semibold text-foreground">{item.title}</h2>
                    <div className="mt-3">
                      <ProtectedPdfPreview kind={item.kind} id={item.recordId} title={item.title} />
                    </div>
                  </div>
                )}
                </React.Fragment>
              ))}
            </div>
          </>
        )}
      </div>
    </PageShell>
  );
}
