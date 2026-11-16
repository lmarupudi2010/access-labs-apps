import React, { createContext, useContext, useEffect, useMemo, useState } from "react";
import {
  applyDocumentLanguage,
  readSiteLanguage,
  writeSiteLanguage,
} from "@/lib/siteLanguage";
import { translate } from "@/lib/siteStrings";

// One place that knows which language the visitor chose. Any component can ask
// for `t` to show a chrome string in that language; a string with no
// translation yet simply comes back in English.
const SiteLanguageContext = createContext({
  language: "en",
  setLanguage: () => {},
  t: (text) => text,
});

export function SiteLanguageProvider({ children }) {
  const [language, setLanguage] = useState(readSiteLanguage);

  useEffect(() => {
    writeSiteLanguage(language);
    applyDocumentLanguage(language);
  }, [language]);

  const value = useMemo(
    () => ({ language, setLanguage, t: (text) => translate(language, text) }),
    [language]
  );

  return (
    <SiteLanguageContext.Provider value={value}>{children}</SiteLanguageContext.Provider>
  );
}

export function useSiteLanguage() {
  return useContext(SiteLanguageContext);
}