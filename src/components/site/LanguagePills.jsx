import React from "react";
import { Globe } from "lucide-react";
import { LANGUAGE_NOTE, SITE_LANGUAGES } from "@/lib/siteLanguage";
import { useSiteLanguage } from "@/components/i18n/SiteLanguageProvider";
import useLibraryIndex from "@/hooks/useLibraryIndex";
import { bookInLanguage, languageCountsOf } from "@/lib/languages";
import { adultShelfOpen, withoutTeluguAdultHealth } from "@/lib/adultHealthGuide";

// The same language choice in the mobile menu: every language on its own button,
// so it is a single tap rather than a dropdown.
export default function LanguagePills() {
  const { language, setLanguage, t } = useSiteLanguage();
  const { books, loading } = useLibraryIndex();
  const listed = adultShelfOpen() ? books : withoutTeluguAdultHealth(books);
  const counts = languageCountsOf(listed, bookInLanguage);

  return (
    <div>
      <p className="px-3 pb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-muted-foreground">
        <Globe className="w-3.5 h-3.5" strokeWidth={1.8} />
        {t("Language")}
      </p>
      <div className="flex flex-wrap gap-2 px-1">
        {SITE_LANGUAGES.map((lang) => {
          const active = lang.id === language;
          const count = counts[lang.id] || 0;
          return (
            <button
              key={lang.id}
              type="button"
              onClick={() => setLanguage(lang.id)}
              aria-pressed={active}
              className={`min-h-11 px-3.5 rounded-xl text-base font-semibold border transition-colors ${
                active
                  ? "bg-primary text-primary-foreground border-primary"
                  : "bg-card text-foreground border-border hover:bg-muted"
              }`}
            >
              <span className="block">{lang.native}</span>
              <span className={`block text-xs font-normal ${active ? "text-primary-foreground/80" : "text-muted-foreground"}`}>
                {loading ? "…" : count ? `${count} ${count === 1 ? "book" : "books"}` : "No books yet"}
              </span>
            </button>
          );
        })}
      </div>
      <p className="px-3 pt-2 text-xs leading-snug text-muted-foreground">
        {t(LANGUAGE_NOTE)}
      </p>
    </div>
  );
}