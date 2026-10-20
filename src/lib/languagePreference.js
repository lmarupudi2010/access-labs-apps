// The site is English only. No other reading language is offered or honoured, so
// the reader always opens English page text, narration and glossary entries, and
// no stored preference can switch it. These four exports keep the reader's
// preference plumbing (useReaderPreferences) working unchanged.

export function getLanguagePreference() {
  return "en";
}

// Always reported as chosen, so a language saved on an older reader preference
// record can never override the site's English-only setting.
export function hasLanguagePreference() {
  return true;
}

export function setLanguagePreference() {
  /* English only — nothing to store */
}

export function subscribeLanguagePreference() {
  return () => {};
}