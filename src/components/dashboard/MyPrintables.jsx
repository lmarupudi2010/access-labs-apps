import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { FileText } from "lucide-react";
import { useAuth } from "@/lib/AuthContext";
import { listUserPrintables } from "@/lib/userPrintables";
import { loadFillableSource } from "@/lib/fillableSource";
import PrintableSheetRow from "@/components/dashboard/PrintableSheetRow";

// Sheets the family filled online, kept on their profile: each row shows how
// much is filled in and can download the filled PDF — built from the saved
// entries when none has been exported yet. Only real saved records are listed,
// so the empty state says what to do rather than showing placeholder numbers.
export default function MyPrintables() {
  const { user } = useAuth();
  const [items, setItems] = useState(null);

  useEffect(() => {
    if (!user?.id) return;
    let cancelled = false;
    (async () => {
      const rows = await listUserPrintables(user.id);
      // The field template behind a saved sheet gives its progress and is what
      // a finished PDF is built from; a sheet whose original product is no
      // longer available simply comes back without one.
      const enriched = await Promise.all(
        rows.map(async (item) => ({
          item,
          form: (await loadFillableSource(item.source_id, item.source_type))?.form || null,
        }))
      );
      if (!cancelled) setItems(enriched);
    })();
    return () => {
      cancelled = true;
    };
  }, [user?.id]);

  if (!items) return null;

  return (
    <section className="mt-10">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-xl font-extrabold text-foreground">My Printables</h2>
        <Link to="/Catalog/Digital" className="text-sm font-semibold text-primary hover:underline">
          Browse printables
        </Link>
      </div>

      {items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-muted/40 p-8 text-center">
          <FileText className="w-8 h-8 text-muted-foreground/40 mx-auto mb-2" strokeWidth={1.5} />
          <p className="text-muted-foreground">Fill any printable and it will be saved here.</p>
          <Link
            to="/Catalog/Digital"
            className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary text-primary-foreground text-sm font-semibold hover:bg-primary/90 transition-colors"
          >
            Find a printable
          </Link>
        </div>
      ) : (
        <div className="space-y-3">
          {items.map(({ item, form }) => (
            <PrintableSheetRow
              key={item.id}
              item={item}
              form={form}
              onDeleted={() =>
                setItems((prev) => (prev || []).filter((row) => row.item.id !== item.id))
              }
            />
          ))}
        </div>
      )}
    </section>
  );
}