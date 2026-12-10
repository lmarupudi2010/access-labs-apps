import React from "react";
import { Loader2, Save, X } from "lucide-react";
import { AGE_BANDS } from "@/lib/ageBands";

// The menu's week runs Monday to Sunday, each day carrying the four meals the
// public week view reads (breakfast, lunch, snack, dinner) plus an optional tip.
export const DAY_NAMES = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
];

const MEALS = [
  { key: "breakfast", label: "Breakfast" },
  { key: "lunch", label: "Lunch" },
  { key: "snack", label: "Snack" },
  { key: "dinner", label: "Dinner" },
];

// The entity's own band list is these three; the rest of the site's bands are
// not offered here because the record cannot store them.
const BANDS = AGE_BANDS.filter((band) => ["3-5", "6-8", "9-12"].includes(band.id));

const EMPTY_DAY = { breakfast: "", lunch: "", snack: "", dinner: "", notes: "" };

// A record's stored days, laid over the fixed Monday–Sunday order, so a missing
// day still gets its row and a stored day keeps its own meals.
export function blankDays(existing) {
  const list = Array.isArray(existing) ? existing : [];
  return DAY_NAMES.map((day) => {
    const found = list.find(
      (entry) => String(entry?.day || "").trim().toLowerCase() === day.toLowerCase()
    );
    return { ...EMPTY_DAY, ...(found || {}), day };
  });
}

const FIELD =
  "mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/20";

function Field({ label, value, onChange, placeholder }) {
  return (
    <label className="block">
      <span className="text-xs font-bold uppercase tracking-wide text-muted-foreground">{label}</span>
      <input
        value={value || ""}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        className={FIELD}
      />
    </label>
  );
}

export default function WeeklyMenuForm({ values, setValues, onSubmit, onCancel, saving }) {
  const set = (key) => (event) => setValues((current) => ({ ...current, [key]: event.target.value }));
  const setDay = (index, key, value) =>
    setValues((current) => ({
      ...current,
      days: current.days.map((day, i) => (i === index ? { ...day, [key]: value } : day)),
    }));

  return (
    <form onSubmit={onSubmit} className="rounded-2xl border border-border bg-card p-6 space-y-6">
      <div>
        <h2 className="font-display text-lg font-extrabold text-foreground">Week</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <Field
            label="Title"
            value={values.title}
            onChange={set("title")}
            placeholder="Weekly Menu for Little Ones"
          />
          <label className="block">
            <span className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
              Age band
            </span>
            <select value={values.age_band} onChange={set("age_band")} className={FIELD}>
              {BANDS.map((band) => (
                <option key={band.id} value={band.id}>
                  {band.label}
                </option>
              ))}
            </select>
          </label>
          <Field
            label="Diet name (optional)"
            value={values.diet_name}
            onChange={set("diet_name")}
            placeholder="The Rainbow Plate"
          />
        </div>
        <label className="mt-3 block">
          <span className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
            Intro (optional)
          </span>
          <textarea
            value={values.intro || ""}
            onChange={set("intro")}
            rows={2}
            placeholder="One or two sentences introducing the week's menu."
            className={FIELD}
          />
        </label>
      </div>

      <div>
        <h2 className="font-display text-lg font-extrabold text-foreground">Meals</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Seven days of breakfast, lunch, snack and dinner. Leave a meal blank when it is not
          planned.
        </p>
        <div className="mt-3 grid gap-4 lg:grid-cols-2">
          {values.days.map((day, index) => (
            <div key={day.day} className="rounded-2xl border border-border bg-background p-4">
              <h3 className="font-bold text-foreground">{day.day}</h3>
              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                {MEALS.map((meal) => (
                  <Field
                    key={meal.key}
                    label={meal.label}
                    value={day[meal.key]}
                    onChange={(value) => setDay(index, meal.key, value)}
                  />
                ))}
              </div>
              <label className="mt-2 block">
                <span className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
                  Note (optional)
                </span>
                <input
                  value={day.notes || ""}
                  onChange={(event) => setDay(index, "notes", event.target.value)}
                  placeholder="A tip for the day"
                  className={FIELD}
                />
              </label>
            </div>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4 border-t border-border pt-4">
        <div className="flex flex-wrap items-center gap-4">
          <label className="inline-flex items-center gap-2 text-sm font-semibold text-foreground">
            <input
              type="checkbox"
              checked={!!values.isPublished}
              onChange={(event) =>
                setValues((current) => ({ ...current, isPublished: event.target.checked }))
              }
              className="h-4 w-4 accent-primary"
            />
            Published
          </label>
          <label className="inline-flex items-center gap-2 text-sm text-muted-foreground">
            Sort order
            <input
              type="number"
              value={values.sortOrder ?? 0}
              onChange={set("sortOrder")}
              className="w-20 rounded-lg border border-border bg-background px-2 py-1 text-sm text-foreground outline-none focus:border-primary"
            />
          </label>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-60"
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            {values.id ? "Save changes" : "Create menu"}
          </button>
          <button
            type="button"
            onClick={onCancel}
            className="inline-flex items-center gap-2 rounded-xl bg-muted px-4 py-2.5 text-sm font-semibold text-foreground hover:bg-muted/70"
          >
            <X className="h-4 w-4" /> Cancel
          </button>
        </div>
      </div>
    </form>
  );
}