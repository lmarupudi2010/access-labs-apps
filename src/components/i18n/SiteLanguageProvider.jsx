import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";
import { base44 } from "@/api/base44Client";
import {
  applyDocumentLanguage,
  readSiteLanguage,
  writeSiteLanguage,
} from "@/lib/siteLanguage";
import { translate } from "@/lib/siteStrings";

// One place that knows which language the visitor chose. Any component can ask
// for `t` to show a chrome string in that language; a string with no
// translation yet simply comes back in English.
//
// A translator's saved wording (SiteLabel) is used ahead of the wording built
// into the label file, so a label can be corrected without a new build.
const SiteLanguageContext = createContext({
  language: "en",
  setLanguage: () => {},
  t: (text) => text,
});

export function SiteLanguageProvider({ children }) {
  const [language, setLanguage] = useState(readSiteLanguage);
  const [labels, setLabels] = useState({ language: "en", map: {} });
  // Kept for the visit, so switching back and forth does not fetch again.
  const cacheRef = useRef({});

  useEffect(() => {
    writeSiteLanguage(language);
    applyDocumentLanguage(language);
  }, [language]);

  useEffect(() => {
    // English is the original the site is written in, so it needs no overrides.
    if (language === "en") return undefined;
    if (cacheRef.current[language]) {
      setLabels({ language, map: cacheRef.current[language] });
      return undefined;
    }
    let cancelled = false;
    base44.entities.SiteLabel
      .filter({ language }, { limit: 500 })
      .then((result) => {
        const rows = Array.isArray(result) ? result : result?.items || [];
        const map = {};
        rows.forEach((row) => {
          if (row?.key && row.value) map[row.key] = row.value;
        });
        cacheRef.current[language] = map;
        if (!cancelled) setLabels({ language, map });
      })
      .catch(() => {
        if (!cancelled) setLabels({ language, map: {} });
      });
    return () => {
      cancelled = true;
    };
  }, [language]);

  const value = useMemo(() => {
    const saved = labels.language === language ? labels.map : {};
    return {
      language,
      setLanguage,
      t: (text) => (text && saved[text]) || translate(language, text),
    };
  }, [language, labels]);

  return (
    <SiteLanguageContext.Provider value={value}>{children}</SiteLanguageContext.Provider>
  );
}

export function useSiteLanguage() {
  return useContext(SiteLanguageContext);
}