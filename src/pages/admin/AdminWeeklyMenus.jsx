import React, { useEffect, useState } from "react";
import { CalendarDays, CheckCircle2, Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useToast } from "@/components/ui/use-toast";
import { bandLabel } from "@/lib/ageBands";
import WeeklyMenuForm, { blankDays } from "@/components/admin/weeklyMenu/WeeklyMenuForm";

// The weekly menus behind the nutrition corner: one per age band, each a week of
// meals that publishes to the public "Weekly Menus" section.
const EMPTY = {
  title: "",
  age_band: "3-5",
  diet_name: "",
  intro: "",
  sortOrder: 0,
  isPublished: false,
  days: blankDays([]),
};

// A day counts as planned once it carries at least one meal.
const mealsPlanned = (menu) =>
  (Array.isArray(menu?.days) ? menu.days : []).filter((day) =>
    ["breakfast", "lunch", "snack", "dinner"].some((key) => String(day?.[key] || "").trim())
  ).length;

export default function AdminWeeklyMenus() {
  const { toast } = useToast();
  const [rows, setRows] = useState(null);
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);

  const load = async () => {
    const result = await base44.entities.WeeklyMenu.list("sortOrder", 200);
    const list = result?.items || result || [];
    setRows(list);
    return list;
  };

  useEffect(() => {
    load().catch(() => setRows([]));
  }, []);

  const startNew = () => setEditing({ ...EMPTY, days: blankDays([]) });
  const startEdit = (menu) =>
    setEditing({
      ...menu,
      diet_name: menu.diet_name || "",
      intro: menu.intro || "",
      sortOrder: menu.sortOrder ?? 0,
      days: blankDays(menu.days),
    });

  const save = async (event) => {
    event.preventDefault();
    if (!editing) return;
    if (!editing.title.trim()) {
      toast({ title: "Give the week a title", variant: "destructive" });
      return;
    }
    setSaving(true);
    try {
      const payload = {
        title: editing.title.trim(),
        age_band: editing.age_band,
        diet_name: editing.diet_name.trim(),
        intro: editing.intro.trim(),
        sortOrder: Number(editing.sortOrder) || 0,
        isPublished: !!editing.isPublished,
        status: editing.isPublished ? "published" : "draft",
        days: editing.days.map(({ day, breakfast, lunch, snack, dinner, notes }) => ({
          day,
          breakfast,
          lunch,
          snack,
          dinner,
          notes,
        })),
      };
      if (editing.id) {
        await base44.entities.WeeklyMenu.update(editing.id, payload);
      } else {
        await base44.entities.WeeklyMenu.create(payload);
      }
      await load();
      setEditing(null);
      toast({ title: editing.id ? "Menu saved" : "Menu created" });
    } catch (error) {
      toast({ title: "Could not save", description: error.message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const togglePublish = async (menu) => {
    const next = !menu.isPublished;
    try {
      await base44.entities.WeeklyMenu.update(menu.id, {
        isPublished: next,
        status: next ? "published" : "draft",
      });
      setRows((current) =>
        (current || []).map((row) =>
          row.id === menu.id ? { ...row, isPublished: next, status: next ? "published" : "draft" } : row
        )
      );
      toast({ title: next ? "Menu published" : "Menu unpublished" });
    } catch (error) {
      toast({ title: "Could not update", description: error.message, variant: "destructive" });
    }
  };

  const remove = async (menu) => {
    if (!confirm(`Delete the weekly menu "${menu.title}"?`)) return;
    try {
      await base44.entities.WeeklyMenu.delete(menu.id);
      await load();
      if (editing?.id === menu.id) setEditing(null);
      toast({ title: "Menu deleted" });
    } catch (error) {
      toast({ title: "Could not delete", description: error.message, variant: "destructive" });
    }
  };

  if (rows === null) {
    return (
      <div className="flex items-center gap-2 p-8 text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" /> Loading weekly menus…
      </div>
    );
  }

  return (
    <div className="space-y-6 p-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-extrabold text-foreground">Weekly Menus</h1>
          <p className="mt-1 max-w-2xl text-muted-foreground">
            One menu per age band, Monday to Sunday. Only a published menu appears in the nutrition
            corner&rsquo;s Weekly Menus section.
          </p>
        </div>
        <button
          type="button"
          onClick={startNew}
          className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
        >
          <Plus className="h-4 w-4" /> Add menu
        </button>
      </div>

      <div className="overflow-hidden rounded-2xl border border-border bg-card soft-shadow">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 text-muted-foreground">
              <tr>
                <th className="px-4 py-3 text-left font-semibold">Week</th>
                <th className="px-4 py-3 text-left font-semibold">Age band</th>
                <th className="px-4 py-3 text-left font-semibold">Diet</th>
                <th className="px-4 py-3 text-left font-semibold">Meals planned</th>
                <th className="px-4 py-3 text-left font-semibold">Published</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-muted-foreground">
                    No weekly menus yet. Add one for each age band.
                  </td>
                </tr>
              ) : (
                rows.map((menu) => (
                  <tr key={menu.id} className="border-t border-border hover:bg-muted/30">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2 font-semibold text-foreground">
                        <CalendarDays className="h-4 w-4 shrink-0 text-primary" />
                        {menu.title}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-foreground/80">{bandLabel(menu.age_band)}</td>
                    <td className="px-4 py-3 text-foreground/80">{menu.diet_name || "—"}</td>
                    <td className="px-4 py-3 text-foreground/80">{mealsPlanned(menu)} of 7 days</td>
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => togglePublish(menu)}
                        className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold transition-colors ${
                          menu.isPublished
                            ? "border-primary/30 bg-primary/10 text-primary"
                            : "border-border bg-background text-muted-foreground"
                        }`}
                      >
                        {menu.isPublished ? (
                          <>
                            <CheckCircle2 className="h-3.5 w-3.5" /> Published
                          </>
                        ) : (
                          "Draft"
                        )}
                      </button>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => startEdit(menu)}
                          aria-label={`Edit ${menu.title}`}
                          className="rounded-lg p-2 text-foreground/70 hover:bg-muted hover:text-primary"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => remove(menu)}
                          aria-label={`Delete ${menu.title}`}
                          className="rounded-lg p-2 text-foreground/70 hover:bg-muted hover:text-destructive"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {editing ? (
        <WeeklyMenuForm
          values={editing}
          setValues={setEditing}
          onSubmit={save}
          onCancel={() => setEditing(null)}
          saving={saving}
        />
      ) : null}
    </div>
  );
}