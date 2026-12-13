import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Download, FileText } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { Image } from "@/components/ui/image";
import { hasText } from "@/lib/homeUtils";
import { resolveImage } from "@/lib/recordImage";
import { loadPrintableCovers } from "@/lib/printableCovers";
import { columnForPrintable } from "@/lib/freePrintableColumns";
import { useDownloadableIds } from "@/lib/protectedDownloads";
import ProtectedDownloadButton from "@/components/downloads/ProtectedDownloadButton";
import PrintablePreviewButton from "@/components/printables/PrintablePreviewButton";

// Printables paired with a book (Printable.related_book). The whole section is
// hidden while the book has none — no empty placeholder blocks.
export default function RelatedPrintables({ bookId }) {
  const [items, setItems] = useState([]);
  const [covers, setCovers] = useState(new Map());
  const [loading, setLoading] = useState(true);
  const withFile = useDownloadableIds("printable");

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const rows = await base44.entities.Printable.filter(
        { related_book: bookId, isPublished: true },
        "sortOrder",
        30
      ).catch(() => []);
      if (cancelled) return;
      const list = (rows?.items || rows || []).filter((item) => columnForPrintable(item));
      setItems(list);
      setCovers(await loadPrintableCovers(list).catch(() => new Map()));
      if (cancelled) return;
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [bookId]);

  if (loading || items.length === 0) return null;

  return (
    <section className="mt-14">
      <h2 className="text-2xl md:text-3xl font-extrabold text-foreground mb-6">
        Printables for this book
      </h2>
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
        {items.map((item) => {
          const image = resolveImage(item) || covers.get(item.id);
          return (
            <div
              key={item.id}
              className="rounded-2xl bg-card border border-border soft-shadow overflow-hidden flex flex-col"
            >
              <Link to={`/catalog/printables/${item.id}`} className="block h-40 bg-muted overflow-hidden">
                {image ? (
                  <Image src={image} alt={`${item.title} preview`} className="w-full h-full object-cover" fittingType="fill" />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-primary bg-gradient-to-br from-accent/15 via-primary/10 to-accent/10">
                    <FileText className="w-9 h-9" strokeWidth={1.5} />
                  </div>
                )}
              </Link>
              <div className="p-5 flex flex-col flex-1">
                <h3 className="font-bold text-foreground leading-tight">{item.title}</h3>
                {hasText(item.description) && (
                  <p className="mt-2 text-sm text-muted-foreground line-clamp-2 flex-1">{item.description}</p>
                )}
                {withFile?.has(String(item.id)) ? (
                  <div className="mt-4 flex flex-wrap gap-2">
                    <PrintablePreviewButton
                      id={item.id}
                      title={item.title}
                      className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-primary/30 text-primary font-semibold hover:bg-primary/10 transition-colors"
                    />
                    <ProtectedDownloadButton
                      kind="printable"
                      id={item.id}
                      title={item.title}
                      icon={<Download className="w-4 h-4" />}
                      className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-primary text-primary-foreground font-semibold hover:bg-primary/90 disabled:opacity-60 transition-colors"
                    />
                  </div>
                ) : (
                  <Link
                    to={`/catalog/printables/${item.id}`}
                    className="mt-4 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-card border border-border font-semibold hover:border-primary/40 transition-colors"
                  >
                    Preview
                  </Link>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}