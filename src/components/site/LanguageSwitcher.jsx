import React from "react";
import { Check, Globe } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { LANGUAGE_NOTE, SITE_LANGUAGES } from "@/lib/siteLanguage";
import { useSiteLanguage } from "@/components/i18n/SiteLanguageProvider";

// Desktop language control: a globe with the current language's two-letter code.
// The list shows every language in its own script, with a line under it saying
// what does and does not change.
export default function LanguageSwitcher() {
  const { language, setLanguage, t } = useSiteLanguage();
  const current = SITE_LANGUAGES.find((lang) => lang.id === language) || SITE_LANGUAGES[0];

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={`${t("Language")}: ${current.native}`}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-foreground/70 hover:text-primary transition-colors outline-none"
      >
        <Globe className="w-4 h-4" strokeWidth={1.8} />
        <span className="hidden xl:inline">{current.short}</span>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64 rounded-xl p-1.5">
        <DropdownMenuLabel className="px-3 pb-1 text-xs font-bold uppercase tracking-wider text-muted-foreground">
          {t("Language")}
        </DropdownMenuLabel>
        {SITE_LANGUAGES.map((lang) => (
          <DropdownMenuItem
            key={lang.id}
            onSelect={() => setLanguage(lang.id)}
            className="rounded-lg px-3 py-2 font-medium"
          >
            <span className="flex-1">{lang.native}</span>
            {lang.id === language && <Check className="w-4 h-4 text-primary" />}
          </DropdownMenuItem>
        ))}
        <DropdownMenuSeparator />
        <p className="px-3 py-2 text-xs leading-snug text-muted-foreground">
          {t(LANGUAGE_NOTE)}
        </p>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}