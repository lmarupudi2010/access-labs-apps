import React, { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { Check, EyeOff, Quote, Star, Trash2 } from "lucide-react";
import { useToast } from "@/components/ui/use-toast";
import { MIN_TESTIMONIALS } from "@/lib/testimonials";

// Where real quotes are added. Nothing is generated here: an admin types the
// words the person actually gave, sets the name and role they agreed to, and
// approves it. The public section only appears once at least three are approved.
const EMPTY = { name: "", role: "", quote: "", rating: "" };

export default function AdminTestimonials() {
  const { toast } = useToast();
  const [rows, setRows] = useState([]);
  const [form, setForm] = useState(EMPTY);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const page = await base44.entities.Testimonial.list("-created_date", 200);
      setRows(page?.items || page || []);
    } catch {
      setRows([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const set = (key) => (event) => setForm((f) => ({ ...f, [key]: event.target.value }));

  const save = async (event) => {
    event.preventDefault();
    if (!form.name.trim() || !form.quote.trim()) {
      toast({ title: "Add a name and the quote", variant: "destructive" });
      return;
    }
    setSaving(true);
    try {
      await base44.entities.Testimonial.create({
        name: form.name.trim(),
        role: form.role.trim(),
        quote: form.quote.trim(),
        rating: form.rating ? Number(form.rating) : undefined,
        isApproved: true,
        sortOrder: rows.length,
      });
      setForm(EMPTY);
      await load();
      toast({ title: "Quote saved" });
    } catch (error) {
      toast({ title: "Could not save", description: error.message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const toggle = async (row) => {
    try {
      await base44.entities.Testimonial.update(row.id, { isApproved: !row.isApproved });
      await load();
    } catch (error) {
      toast({ title: "Could not update", description: error.message, variant: "destructive" });
    }
  };

  const remove = async (row) => {
    try {
      await base44.entities.Testimonial.delete(row.id);
      await load();
      toast({ title: "Quote removed" });
    } catch (error) {
      toast({ title: "Could not remove", description: error.message, variant: "destructive" });
    }
  };

  const approved = rows.filter((row) => row.isApproved).length;
  const FIELD =
    "w-full rounded-xl border border-border bg-card px-3.5 py-2.5 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/20";

  return (
    <div className="mx-auto max-w-4xl p-6">
      <h1 className="font-display text-2xl font-extrabold text-foreground">Testimonials</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        Real quotes only, in the person&rsquo;s own words. The public &ldquo;What families and
        teachers say&rdquo; section stays hidden until {MIN_TESTIMONIALS} quotes are approved —
        currently {approved} approved.
      </p>

      <form onSubmit={save} className="mt-6 rounded-2xl border border-border bg-background p-5">
        <h2 className="font-display text-lg font-extrabold text-foreground">Add a quote</h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className="block">
            <span className="text-xs font-semibold text-muted-foreground">Name</span>
            <input value={form.name} onChange={set("name")} placeholder="Priya K." className={`mt-1 ${FIELD}`} />
          </label>
          <label className="block">
            <span className="text-xs font-semibold text-muted-foreground">Role (optional)</span>
            <input
              value={form.role}
              onChange={set("role")}
              placeholder="Parent of two, Year 1 teacher…"
              className={`mt-1 ${FIELD}`}
            />
          </label>
        </div>
        <label className="mt-3 block">
          <span className="text-xs font-semibold text-muted-foreground">Quote</span>
          <textarea
            value={form.quote}
            onChange={set("quote")}
            rows={4}
            placeholder="Their exact words"
            className={`mt-1 ${FIELD}`}
          />
        </label>
        <div className="mt-3 flex flex-wrap items-end gap-3">
          <label className="block">
            <span className="text-xs font-semibold text-muted-foreground">Stars (optional)</span>
            <select value={form.rating} onChange={set("rating")} className={`mt-1 ${FIELD}`}>
              <option value="">No rating given</option>
              {[5, 4, 3, 2, 1].map((n) => (
                <option key={n} value={n}>
                  {n} star{n === 1 ? "" : "s"}
                </option>
              ))}
            </select>
          </label>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-60"
          >
            {saving ? "Saving…" : "Save quote"}
          </button>
        </div>
      </form>

      <div className="mt-8">
        <h2 className="font-display text-lg font-extrabold text-foreground">Saved quotes</h2>
        {loading ? (
          <p className="mt-3 text-sm text-muted-foreground">Loading…</p>
        ) : rows.length === 0 ? (
          <div className="mt-3 rounded-2xl border border-dashed border-border bg-muted/40 p-8 text-center text-sm text-muted-foreground">
            No quotes yet. Add the first real one above — the public section stays hidden until there
            are {MIN_TESTIMONIALS}.
          </div>
        ) : (
          <ul className="mt-3 space-y-3">
            {rows.map((row) => (
              <li key={row.id} className="rounded-2xl border border-border bg-card p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-bold text-foreground">
                      {row.name}
                      {row.role ? <span className="font-normal text-muted-foreground"> · {row.role}</span> : null}
                    </p>
                    <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
                      <Quote className="h-3 w-3" />
                      {row.quote}
                    </p>
                    {Number(row.rating) > 0 && (
                      <p className="mt-1 flex items-center gap-0.5">
                        {Array.from({ length: Number(row.rating) }).map((_, i) => (
                          <Star key={i} className="h-3.5 w-3.5 fill-current text-accent" />
                        ))}
                      </p>
                    )}
                  </div>
                  <div className="flex shrink-0 gap-2">
                    <button
                      type="button"
                      onClick={() => toggle(row)}
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold ${
                        row.isApproved
                          ? "border-primary/30 bg-primary/10 text-primary"
                          : "border-border bg-background text-muted-foreground"
                      }`}
                    >
                      {row.isApproved ? <Check className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                      {row.isApproved ? "Showing" : "Hidden"}
                    </button>
                    <button
                      type="button"
                      onClick={() => remove(row)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs font-semibold text-destructive"
                    >
                      <Trash2 className="h-3.5 w-3.5" /> Delete
                    </button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}