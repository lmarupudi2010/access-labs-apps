import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Download, FileText } from "lucide-react";
import DigitalCatalogCard from "@/components/catalog/DigitalCatalogCard";
import LoadError from "@/components/shared/LoadError";
import RecordImage from "@/components/shared/RecordImage";
import { loadPublished } from "@/lib/categoryBrowse";
import { isActivityPackProduct, isFreeProduct } from "@/lib/digitalProducts";
import { useDownloadableIds } from "@/lib/protectedDownloads";
import ProtectedDownloadButton from "@/components/downloads/ProtectedDownloadButton";
import DigitalBuyButton from "@/components/shared/DigitalBuyButton";
import { hasText } from "@/lib/homeUtils";
import { loadPrintableCovers } from "@/lib/printableCovers";
import { resolveImage } from "@/lib/recordImage";

const ACTION =
  "inline-flex min-h-11 items-center gap-1.5 rounded-full border border-border bg-background px-3 py-1.5 text-xs font-semibold text-primary hover:border-primary/40";

function byNewest(a, b) {
  return String(b.created_date || "").localeCompare(String(a.created_date || ""));
}

// Activities and digital products are not books, so the new-items library
// loads those catalogues only when their button is pressed, newest first.
export default function NewCatalogResults({ kind }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const printableFiles = useDownloadableIds("printable");
  const productFiles = useDownloadableIds("digital");

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setFailed(false);
    (async () => {
      try {
        if (kind === "digital") {
          const products = await loadPublished("DigitalProduct");
          if (cancelled) return;
          setItems([...products].sort(byNewest));
        } else {
          const [printables, products] = await Promise.all([
            loadPublished("Printable"),
            loadPublished("DigitalProduct"),
          ]);
          const sheets = printables.filter(
            (row) => String(row?.category || "").trim().toLowerCase() === "activity packs" && hasText(row?.title)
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
            created_date: row.created_date || "",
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
                created_date: row.created_date || "",
              };
            });
          if (cancelled) return;
          setItems([...fromPrintables, ...fromProducts].sort(byNewest));
        }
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
  }, [kind, reloadKey]);

  if (loading) {
    return (
      <div className="mt-8 grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="h-80 rounded-2xl bg-muted animate-pulse" />
        ))}
      </div>
    );
  }
  if (failed) {
    return (
      <div className="mt-8">
        <LoadError
          noun={kind === "digital" ? "digital products" : "activities"}
          onRetry={() => setReloadKey((key) => key + 1)}
        />
      </div>
    );
  }
  if (items.length === 0) {
    return (
      <p className="mt-8 text-muted-foreground">
        {kind === "digital" ? "No digital products are published yet." : "No activities are published yet."}
      </p>
    );
  }

  const noun = kind === "digital" ? "digital product" : "activity";
  return (
    <div className="mt-8">
      <p className="mb-6 text-sm text-muted-foreground">
        {items.length} {items.length === 1 ? noun : `${noun}s`}, newest first
      </p>
      {kind === "digital" ? (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {items.map((item) => (
            <DigitalCatalogCard key={item.id} item={item} />
          ))}
        </div>
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => (
            <article key={item.id} className="flex flex-col rounded-2xl border border-border bg-card p-3 soft-shadow">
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
                  (item.kind === "digital" ? productFiles : printableFiles)?.has(String(item.recordId)) && (
                    <ProtectedDownloadButton
                      kind={item.kind}
                      id={item.recordId}
                      title={item.title}
                      icon={<Download className="h-3.5 w-3.5" />}
                      className={`${ACTION} disabled:opacity-60`}
                    />
                  )
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
