import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Download, FileText, Loader2, Pencil, Trash2 } from "lucide-react";
import { useAuth } from "@/lib/AuthContext";
import { useToast } from "@/components/ui/use-toast";
import { deleteUserPrintable, listUserPrintables, openStoredPdf } from "@/lib/userPrintables";

// Sheets the family filled online, kept on their profile: reopen to add more,
// download the filled PDF, or delete. Only real saved records are listed — the
// empty state says what to do rather than showing placeholder numbers.
export default function MyPrintables() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [items, setItems] = useState(null);
  const [confirmId, setConfirmId] = useState(null);
  const [busyId, setBusyId] = useState(null);

  useEffect(() => {
    if (!user?.id) return;
    let cancelled = false;
    listUserPrintables(user.id).then((rows) => {
      if (!cancelled) setItems(rows);
    });
    return () => {
      cancelled = true;
    };
  }, [user?.id]);

  const handleDownload = async (item) => {
    setBusyId(item.id);
    try {
      await openStoredPdf(item.pdf_url);
    } catch {
      toast({
        title: "That download link has expired",
        description: "Open the sheet and build a fresh PDF.",
        variant: "destructive",
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (item) => {
    setBusyId(item.id);
    try {
      await deleteUserPrintable(item.id);
      setItems((prev) => (prev || []).filter((row) => row.id !== item.id));
      toast({ title: "Removed from your printables" });
    } catch {
      toast({ title: "We couldn't delete that just now", variant: "destructive" });
    } finally {
      setBusyId(null);
      setConfirmId(null);
    }
  };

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
          {items.map((item) => (
            <div
              key={item.id}
              className="flex flex-wrap items-center gap-3 p-3 rounded-2xl bg-card border border-border"
            >
              <div className="flex-1 min-w-0">
                <h3 className="font-bold text-foreground truncate">
                  {item.source_title || "Printable"}
                </h3>
                <p className="text-xs text-muted-foreground">
                  Saved{" "}
                  {new Date(item.updated_date).toLocaleDateString("en-US", {
                    month: "short",
                    day: "numeric",
                    year: "numeric",
                  })}
                </p>
              </div>

              {confirmId === item.id ? (
                <div className="flex items-center gap-2">
                  <span className="text-sm text-muted-foreground">Delete this sheet?</span>
                  <button
                    type="button"
                    onClick={() => handleDelete(item)}
                    disabled={busyId === item.id}
                    className="px-3 py-2 rounded-xl bg-destructive text-destructive-foreground text-sm font-semibold hover:bg-destructive/90 disabled:opacity-60 transition-colors"
                  >
                    Yes, delete
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmId(null)}
                    className="px-3 py-2 rounded-xl bg-muted text-foreground text-sm font-semibold hover:bg-muted/70 transition-colors"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <Link
                    to={`/fill-printable/${item.source_id}${
                      item.source_type === "printable" ? "?kind=printable" : ""
                    }`}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-muted text-foreground text-sm font-semibold hover:bg-muted/70 transition-colors"
                  >
                    <Pencil className="w-4 h-4" /> Edit
                  </Link>
                  {item.pdf_url && (
                    <button
                      type="button"
                      onClick={() => handleDownload(item)}
                      disabled={busyId === item.id}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-coral text-coral-foreground text-sm font-semibold hover:bg-coral/90 disabled:opacity-60 transition-colors"
                    >
                      {busyId === item.id ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Download className="w-4 h-4" />
                      )}
                      Download
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setConfirmId(item.id)}
                    aria-label={`Delete ${item.source_title || "sheet"}`}
                    className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-muted text-muted-foreground hover:text-destructive hover:bg-muted/70 transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}