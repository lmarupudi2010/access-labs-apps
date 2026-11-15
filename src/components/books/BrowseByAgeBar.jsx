import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Calendar } from "lucide-react";
import { AGE_BANDS, themeLabel } from "@/lib/bookFilters";

const FIELD =
  "w-full h-12 rounded-xl border border-input bg-background px-3 text-sm font-medium text-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-ring";

// One bar to find books three ways: an age range, a theme, or part of a title.
// The single "Browse by Age" button opens the catalogue with whichever of them
// the reader filled in, so the result page keeps the choice in its address.
export default function BrowseByAgeBar({ themes = [] }) {
  const navigate = useNavigate();
  const [age, setAge] = useState("");
  const [theme, setTheme] = useState("");
  const [name, setName] = useState("");

  const submit = (e) => {
    e.preventDefault();
    const p = new URLSearchParams();
    if (age) p.set("ageRange", age);
    if (theme) p.set("theme", theme);
    if (name.trim()) p.set("q", name.trim());
    const query = p.toString();
    navigate(`/Catalog/Books${query ? `?${query}` : ""}`);
  };

  return (
    <form
      onSubmit={submit}
      className="mt-8 rounded-2xl border border-border bg-card p-5 soft-shadow"
    >
      <div className="grid gap-3 md:grid-cols-3">
        <label className="block">
          <span className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-muted-foreground">
            Age range
          </span>
          <select value={age} onChange={(e) => setAge(e.target.value)} className={FIELD}>
            <option value="">Any age</option>
            {AGE_BANDS.map((band) => (
              <option key={band.id} value={band.id}>
                {band.label}
              </option>
            ))}
          </select>
        </label>

        <label className="block">
          <span className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-muted-foreground">
            Theme
          </span>
          <select value={theme} onChange={(e) => setTheme(e.target.value)} className={FIELD}>
            <option value="">Any theme</option>
            {themes.map((t) => (
              <option key={t} value={t}>
                {themeLabel(t)}
              </option>
            ))}
          </select>
        </label>

        <label className="block">
          <span className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-muted-foreground">
            Book name
          </span>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Title, author or series…"
            aria-label="Book name"
            className={FIELD}
          />
        </label>
      </div>

      <button
        type="submit"
        className="mt-4 inline-flex items-center gap-2 px-6 py-3.5 rounded-2xl bg-primary text-primary-foreground font-semibold soft-shadow hover:bg-primary/90 transition-colors"
      >
        <Calendar className="w-4 h-4" /> Browse by Age
      </button>
    </form>
  );
}