import React from "react";
import { Globe, Check } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { LANGUAGE_NAMES } from "@/lib/languages";
import { useLanguagePreference } from "@/hooks/useLanguagePreference";

const LANGUAGES = Object.entries(LANGUAGE_NAMES);

// Site-wide language switcher. Any visitor can pick a reading language; the
// choice is remembered on the device and honoured by the reader.
export default function LanguageDropdown() {
  const [language, setLanguage] = useLanguagePreference();
  const current = LANGUAGE_NAMES[language] || "English";

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label={`Reading language: ${current}. Change language`}
          className="inline-flex items-center gap-1.5 h-10 px-3 rounded-xl bg-muted text-foreground text-sm font-medium hover:bg-muted/70 transition-colors"
        >
          <Globe className="w-4 h-4 shrink-0" />
          <span className="hidden sm:inline max-w-[7rem] truncate">{current}</span>
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <div className="max-h-[70vh] overflow-y-auto">
          {LANGUAGES.map(([code, name]) => (
            <DropdownMenuItem
              key={code}
              onSelect={() => setLanguage(code)}
              className="flex items-center justify-between gap-3"
            >
              <span>{name}</span>
              {language === code && <Check className="w-4 h-4 text-primary shrink-0" />}
            </DropdownMenuItem>
          ))}
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}