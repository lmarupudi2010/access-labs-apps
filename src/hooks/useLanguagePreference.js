import { useCallback, useEffect, useState } from "react";
import {
  getLanguagePreference,
  setLanguagePreference,
  subscribeLanguagePreference,
} from "@/lib/languagePreference";

// Reads/writes the device-wide reading language and re-renders when it changes
// anywhere (header dropdown or the reader settings panel).
export function useLanguagePreference() {
  const [language, setLanguageState] = useState(() => getLanguagePreference());

  useEffect(() => subscribeLanguagePreference(setLanguageState), []);

  const setLanguage = useCallback((code) => setLanguagePreference(code), []);

  return [language, setLanguage];
}