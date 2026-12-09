import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Palette } from "lucide-react";
import { base44 } from "@/api/base44Client";
import PrintableCard from "@/components/shared/PrintableCard";

// The coloring books included with a complete collection. Every published
// color-and-print sheet belongs to the collection, so this list fills itself as
// sheets are added to the printables catalogue.
export default function BundleColoringBooks() {
  const [sheets, setSheets] = useState([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const rows = await base44.entities.Printable.filter(
        { isPublished: true, status: "published" },
        "sortOrder",
        100
      ).catch(() => []);
      if (cancelled) return;
      setSheets(
        (rows || []).filter(
          (row) => row.category === "Coloring Pages" || row.skill === "colouring"
        )
      );
      setLoaded(true);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  if (!loaded) return null;

  return (
    <section className="mt-12">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-extrabold text-foreground inline-flex items-center gap-2">
            <Palette className="w-6 h-6 text-primary" strokeWidth={1.8} /> Coloring books
          </h2>
          <p className="mt-1 text-muted-foreground">
            {sheets.length > 0
              ? `All ${sheets.length} coloring ${sheets.length === 1 ? "book is" : "books are"} included with the Complete Collection.`
              : "Every coloring book joins the Complete Collection as it is published."}
          </p>
        </div>
        <Link to="/free-unpaid-printables" className="text-sm font-semibold text-primary hover:text-accent">
          See all printables
        </Link>
      </div>

      {sheets.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-dashed border-border bg-muted/40 p-10 text-center text-muted-foreground">
          The coloring books are being finished — they'll appear here, included with the collection.
        </div>
      ) : (
        <div className="mt-6 grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {sheets.map((sheet) => (
            <PrintableCard key={sheet.id} item={sheet} />
          ))}
        </div>
      )}
    </section>
  );
}