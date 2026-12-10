import React, { useEffect, useState } from "react";
import { Plus, Pencil, Trash2, Loader2 } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useToast } from "@/components/ui/use-toast";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import EntityForm from "@/components/admin/EntityForm";

// The app never deletes a Book or a BookPage record: a title is archived by
// unpublishing it, and a page is hidden, so both stay recoverable forever.
const NEVER_DELETE = new Set(["Book", "BookPage"]);

export default function EntityManager({ entityName, title, columns, fields, defaultValues, sortBy, afterCreate, editorExtra, filters = [] }) {
  const { toast } = useToast();
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  // An optional filter bar over the loaded rows: each filter is {key, label,
  // match(row)}. No filters means the list behaves exactly as before.
  const [activeFilter, setActiveFilter] = useState("all");
  const [editing, setEditing] = useState(null);
  const [open, setOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  // Book and BookPage are never deleted in this app — a title or a page is
  // archived (unpublished) instead, so its admin list offers no delete action at
  // all. Nothing in this screen can remove one.
  const canDelete = !NEVER_DELETE.has(entityName);
  const singular = title.replace(/s$/i, "");

  const fetchRows = async () => {
    setLoading(true);
    try {
      const r = await base44.entities[entityName].list(sortBy || "-created_date", 500);
      setRows(r || []);
    } catch (e) {
      toast({ title: "Failed to load", description: e.message, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRows();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entityName]);

  const openNew = () => {
    setEditing({ ...defaultValues });
    setOpen(true);
  };
  const openEdit = (row) => {
    setEditing({ ...row });
    setOpen(true);
  };

  const save = async (values) => {
    setSubmitting(true);
    try {
      if (editing.id) {
        await base44.entities[entityName].update(editing.id, values);
        toast({ title: "Saved", description: `${singular} updated.` });
      } else {
        const created = await base44.entities[entityName].create(values);
        toast({ title: "Created", description: `${singular} added.` });
        // A catalogue number is given once, when the record first exists. A
        // failure here never hides the record that was just created.
        if (afterCreate && created?.id) await afterCreate(created).catch(() => {});
      }
      setOpen(false);
      setEditing(null);
      fetchRows();
    } catch (e) {
      toast({ title: "Save failed", description: e.message, variant: "destructive" });
    } finally {
      setSubmitting(false);
    }
  };

  const toggle = async (row, field) => {
    try {
      await base44.entities[entityName].update(row.id, { [field]: !row[field] });
      setRows((p) => p.map((r) => (r.id === row.id ? { ...r, [field]: !r[field] } : r)));
    } catch (e) {
      toast({ title: "Update failed", description: e.message, variant: "destructive" });
    }
  };

  const doDelete = async () => {
    if (!deleteTarget) return;
    if (!canDelete) {
      setDeleteTarget(null);
      toast({ title: "Not deleted", description: `${singular} records are archived, never deleted.` });
      return;
    }
    try {
      await base44.entities[entityName].delete(deleteTarget.id);
      toast({ title: "Deleted", description: `${singular} removed.` });
      setDeleteTarget(null);
      fetchRows();
    } catch (e) {
      toast({ title: "Delete failed", description: e.message, variant: "destructive" });
    }
  };

  const activeMatcher = filters.find((f) => f.key === activeFilter);
  const visibleRows = activeMatcher ? rows.filter((row) => activeMatcher.match(row)) : rows;

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-extrabold text-foreground">{title}</h1>
        <button
          onClick={openNew}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary text-primary-foreground text-sm font-semibold hover:bg-primary/90"
        >
          <Plus className="w-4 h-4" /> Add New
        </button>
      </div>

      {filters.length > 0 && (
        <div className="mb-4 flex flex-wrap items-center gap-2">
          {[{ key: "all", label: "All", match: () => true }, ...filters].map((f) => {
            const count = rows.filter((row) => f.match(row)).length;
            const on = activeFilter === f.key;
            return (
              <button
                key={f.key}
                type="button"
                onClick={() => setActiveFilter(f.key)}
                aria-pressed={on}
                className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-sm font-semibold transition-colors ${
                  on
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-card text-foreground hover:bg-muted"
                }`}
              >
                {f.label}
                <span className={on ? "text-primary-foreground/80" : "text-muted-foreground"}>{count}</span>
              </button>
            );
          })}
        </div>
      )}

      <div className="rounded-2xl bg-card border border-border soft-shadow overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 text-muted-foreground">
              <tr>
                {columns.map((c) => (
                  <th key={c.key} className="text-left font-semibold px-4 py-3 whitespace-nowrap">
                    {c.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={columns.length} className="px-4 py-10 text-center text-muted-foreground">
                    <Loader2 className="w-5 h-5 animate-spin inline" />
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={columns.length} className="px-4 py-10 text-center text-muted-foreground">
                    No records yet.
                  </td>
                </tr>
              ) : visibleRows.length === 0 ? (
                <tr>
                  <td colSpan={columns.length} className="px-4 py-10 text-center text-muted-foreground">
                    No records match this filter.
                  </td>
                </tr>
              ) : (
                visibleRows.map((row) => (
                  <tr key={row.id} className="border-t border-border hover:bg-muted/30">
                    {columns.map((c) => (
                      <td key={c.key} className="px-4 py-3 align-middle">
                        {renderCell(c, row, toggle, () => openEdit(row), canDelete ? () => setDeleteTarget(row) : null)}
                      </td>
                    ))}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) setEditing(null); }}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editing?.id ? `Edit ${singular}` : `New ${singular}`}</DialogTitle>
          </DialogHeader>
          {editing && (
            <>
              <EntityForm
                fields={fields}
                initialValues={editing}
                onSubmit={save}
                onCancel={() => { setOpen(false); setEditing(null); }}
                submitting={submitting}
              />
              {/* A record's own extra panel, below the form and outside it, so
                  its controls never submit the form. Only on saved records. */}
              {editing.id && editorExtra ? editorExtra(editing) : null}
            </>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={!!deleteTarget} onOpenChange={(o) => { if (!o) setDeleteTarget(null); }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Delete this record?</DialogTitle>
            <DialogDescription>
              This action cannot be undone. "{deleteTarget?.title || deleteTarget?.name}" will be permanently removed.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteTarget(null)}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={doDelete}>
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function renderCell(c, row, toggle, onEdit, onDelete) {
  const v = row[c.key];
  if (c.type === "actions") {
    return (
      <div className="flex items-center gap-1">
        <button onClick={onEdit} className="p-2 rounded-lg hover:bg-muted text-foreground/70 hover:text-primary">
          <Pencil className="w-4 h-4" />
        </button>
        {onDelete && (
          <button onClick={onDelete} className="p-2 rounded-lg hover:bg-muted text-foreground/70 hover:text-destructive">
            <Trash2 className="w-4 h-4" />
          </button>
        )}
      </div>
    );
  }
  if (c.type === "toggle") {
    return <Switch checked={!!v} onCheckedChange={() => toggle(row, c.key)} />;
  }
  if (c.type === "image") {
    return v ? (
      <img src={v} alt="" className="w-10 h-14 rounded object-cover" />
    ) : (
      <div className="w-10 h-14 rounded bg-muted" />
    );
  }
  if (c.render) return c.render(v, row);
  if (v == null || v === "") return <span className="text-muted-foreground/40">—</span>;
  return String(v);
}