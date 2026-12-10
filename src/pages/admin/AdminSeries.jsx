import React, { useEffect, useState } from "react";
import { Layers, Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useToast } from "@/components/ui/use-toast";
import { seriesSlug } from "@/lib/seriesCatalog";

const EMPTY = { name: "", order: "", description: "" };

const FIELD =
  "mt-1 w-full px-3 py-2 rounded-xl border border-border bg-background focus:border-primary outline-none";

// Admin manager for the Series records behind /series and each series' own
// page: its name, its place in the series list, and the intro a parent reads.
// The public page's address comes from the name, so it is derived on save.
export default function AdminSeries() {
  const { toast } = useToast();
  const [rows, setRows] = useState(null);
  const [editing, setEditing] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = async () => {
    const page = await base44.entities.Series.list({ sort: "order", limit: 500 });
    const items = Array.isArray(page) ? page : page?.items || [];
    setRows(items);
    return items;
  };

  useEffect(() => {
    load().catch(() => setRows([]));
  }, []);

  const startNew = () => setEditing({ ...EMPTY, order: rows?.length ?? 0, _isNew: true });
  const startEdit = (row) =>
    setEditing({
      id: row.id,
      slug: row.slug || "",
      name: row.name || "",
      order: row.order ?? "",
      description: row.description || "",
    });

  const save = async () => {
    if (!editing) return;
    if (!editing.name.trim()) {
      toast({ title: "A series needs a name", variant: "destructive" });
      return;
    }
    setBusy(true);
    try {
      const name = editing.name.trim();
      const payload = {
        name,
        slug: editing.slug || seriesSlug(name),
        order: editing.order === "" ? 0 : Number(editing.order) || 0,
        description: editing.description.trim(),
      };
      if (editing._isNew) {
        await base44.entities.Series.create(payload);
      } else {
        await base44.entities.Series.update(editing.id, payload);
      }
      await load();
      setEditing(null);
      toast({ title: "Series saved" });
    } catch (e) {
      toast({
        title: "Couldn't save that series",
        description: String(e?.message || ""),
        variant: "destructive",
      });
    } finally {
      setBusy(false);
    }
  };

  const remove = async (row) => {
    if (!confirm(`Delete the series "${row.name}"? Its books stay in the library.`)) return;
    setBusy(true);
    try {
      await base44.entities.Series.delete(row.id);
      await load();
      toast({ title: "Series deleted" });
    } catch (e) {
      toast({ title: "Couldn't delete that series", variant: "destructive" });
    } finally {
      setBusy(false);
    }
  };

  if (rows === null) {
    return (
      <div className="p-8 flex items-center gap-2 text-muted-foreground">
        <Loader2 className="w-4 h-4 animate-spin" /> Loading series…
      </div>
    );
  }

  return (
    <div className="p-8 space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-extrabold text-foreground">Series</h1>
          <p className="mt-1 text-muted-foreground">
            The name, order and description of each series. Order decides where a series sits on
            the series list; the description is the intro on its own page.
          </p>
        </div>
        <button
          type="button"
          onClick={startNew}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary text-primary-foreground font-semibold hover:bg-primary/90 transition-colors"
        >
          <Plus className="w-4 h-4" /> Add series
        </button>
      </div>

      {editing ? (
        <div className="rounded-2xl bg-card border border-border p-6 space-y-4">
          <h2 className="font-bold text-foreground flex items-center gap-2">
            <Layers className="w-4 h-4 text-primary" />
            {editing._isNew ? "New series" : `Edit ${editing.name || ""}`}
          </h2>
          <div className="grid sm:grid-cols-2 gap-4">
            <label className="block">
              <span className="text-xs font-bold uppercase tracking-wide text-muted-foreground">Name</span>
              <input
                value={editing.name}
                onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                className={FIELD}
              />
            </label>
            <label className="block">
              <span className="text-xs font-bold uppercase tracking-wide text-muted-foreground">Order</span>
              <input
                type="number"
                value={editing.order}
                onChange={(e) => setEditing({ ...editing, order: e.target.value })}
                className={FIELD}
              />
            </label>
          </div>
          <label className="block">
            <span className="text-xs font-bold uppercase tracking-wide text-muted-foreground">Description</span>
            <textarea
              rows={4}
              value={editing.description}
              onChange={(e) => setEditing({ ...editing, description: e.target.value })}
              className={FIELD}
            />
          </label>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={save}
              disabled={busy}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary text-primary-foreground font-semibold hover:bg-primary/90 disabled:opacity-60 transition-colors"
            >
              {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Pencil className="w-4 h-4" />}
              {editing._isNew ? "Create series" : "Save changes"}
            </button>
            <button
              type="button"
              onClick={() => setEditing(null)}
              className="px-4 py-2.5 rounded-xl bg-muted text-foreground font-semibold hover:bg-muted/70 transition-colors"
            >
              Cancel
            </button>
          </div>
        </div>
      ) : null}

      {rows.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-muted/40 p-10 text-center text-muted-foreground">
          No series records yet. Add the first one above.
        </div>
      ) : (
        <div className="rounded-2xl bg-card border border-border overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-muted/60 text-left">
                <tr>
                  <th className="px-4 py-3 font-bold text-foreground">Series</th>
                  <th className="px-4 py-3 font-bold text-foreground">Order</th>
                  <th className="px-4 py-3 font-bold text-foreground">Description</th>
                  <th className="px-4 py-3 font-bold text-foreground">Books</th>
                  <th className="px-4 py-3 font-bold text-foreground text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.id} className="border-t border-border align-top">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-foreground">{row.name}</p>
                      <p className="text-xs text-muted-foreground">{row.slug || seriesSlug(row.name)}</p>
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">{row.order ?? 0}</td>
                    <td className="px-4 py-3 text-muted-foreground max-w-md">
                      <span className="line-clamp-2">{row.description || "—"}</span>
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">{(row.books || []).length}</td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => startEdit(row)}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-border text-foreground font-semibold hover:bg-muted transition-colors"
                        >
                          <Pencil className="w-3.5 h-3.5" /> Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => remove(row)}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-border text-destructive font-semibold hover:bg-destructive/5 transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" /> Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}