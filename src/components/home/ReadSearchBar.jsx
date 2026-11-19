import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Search } from "lucide-react";
import { useSiteLanguage } from "@/components/i18n/SiteLanguageProvider";

// The search bar at the top of the Read tab. A title, an author or a genre typed
// here opens the library already narrowed to it (the library reads `q` from the
// address), so the reader keeps browsing the shelf instead of a blank results page.
export default function ReadSearchBar({ onNavigate }) {
  const [value, setValue] = useState("");
  const navigate = useNavigate();
  const { t } = useSiteLanguage();

  const submit = (event) => {
    event.preventDefault();
    const q = value.trim();
    onNavigate?.();
    navigate(q ? `/books?q=${encodeURIComponent(q)}` : "/books");
    setValue("");
  };

  return (
    <form role="search" onSubmit={submit} className="flex items-center gap-2">
      <div className="relative flex-1">
        <Search
          aria-hidden="true"
          className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground"
        />
        <input
          type="search"
          value={value}
          onChange={(event) => setValue(event.target.value)}
          // The Read panel is a menu, and a menu watches the keys pressed inside
          // it. Stopping them here leaves typing (and Enter to search) to the field.
          onKeyDown={(event) => event.stopPropagation()}
          placeholder={t("Title, author or genre…")}
          aria-label={t("Search books by title, author or genre")}
          className="w-full h-11 pl-9 pr-3 rounded-xl border border-border bg-card text-sm text-foreground placeholder:text-muted-foreground outline-none focus:border-primary transition-colors"
        />
      </div>
      <button
        type="submit"
        className="h-11 px-4 rounded-xl bg-primary text-primary-foreground text-sm font-semibold hover:bg-primary/90 transition-colors"
      >
        {t("Search")}
      </button>
    </form>
  );
}