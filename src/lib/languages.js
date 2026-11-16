// Every language a catalogue can be filtered by, defined once. The list is
// always shown in full, but a language the shelf does not hold yet is offered as
// "coming soon" rather than a checkbox that leads to an empty page — so the
// filter can only ever describe titles that really exist.

export const LANGUAGES = [
  { id: "en", label: "English", native: "English" },
  { id: "hi", label: "Hindi", native: "हिन्दी" },
  { id: "te", label: "Telugu", native: "తెలుగు" },
  { id: "ta", label: "Tamil", native: "தமிழ்" },
  { id: "es", label: "Spanish", native: "Español" },
];

export const LANGUAGE_IDS = LANGUAGES.map((lang) => lang.id);

// Both codes ("te") and the names records are written with ("Telugu") resolve to
// the same id, so a printable and a book can be filtered by the same value.
const ALIASES = {
  en: "en",
  english: "en",
  hi: "hi",
  hindi: "hi",
  te: "te",
  telugu: "te",
  ta: "ta",
  tamil: "ta",
  es: "es",
  spanish: "es",
  "español": "es",
};

export function languageId(value) {
  return ALIASES[String(value || "").trim().toLowerCase()] || "";
}

// "Hindi (हिन्दी)" — English needs no second name.
export function languageLabel(id) {
  const lang = LANGUAGES.find((l) => l.id === languageId(id));
  if (!lang) return "";
  return lang.native === lang.label ? lang.label : `${lang.label} (${lang.native})`;
}

// The languages a book can actually be read in, from the fields it carries.
export function bookLanguages(book) {
  const ids = new Set([languageId(book?.language) || "en"]);
  if (book?.hasSpanishEdition) ids.add("es");
  if (book?.hindiPilot) ids.add("hi");
  return [...ids];
}

export function bookInLanguage(book, id) {
  const target = languageId(id);
  return !!target && bookLanguages(book).includes(target);
}

// A printable's own language: its stored value, or English when none is recorded.
export function recordLanguage(record) {
  return languageId(record?.language) || "en";
}

// How many records each language covers, so an option can say how much is there.
export function languageCountsOf(items, has) {
  return LANGUAGES.reduce((counts, lang) => {
    counts[lang.id] = items.filter((item) => has(item, lang.id)).length;
    return counts;
  }, {});
}

// The languages with nothing on the shelf yet.
export function languagesComingSoon(items, has) {
  // English is the language every record is written in, so it is never "coming
  // soon" — not even before the catalogue has finished loading.
  return LANGUAGES.filter((lang) => lang.id !== "en" && !items.some((item) => has(item, lang.id))).map(
    (lang) => lang.id
  );
}