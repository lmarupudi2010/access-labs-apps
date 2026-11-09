// The app's language list. One definition each, so the book page, the reader,
// the library filter, the homepage count and the narration voice can never
// disagree. A language is only "published" when at least one reviewed
// translation of it has been published; everything else is a preview.

export const LANGUAGE_LABELS: Record<string, string> = {
  en: "English",
  es: "Español",
  hi: "हिन्दी",
  te: "తెలుగు",
  ta: "தமிழ்",
  kn: "ಕನ್ನಡ",
  ml: "മലയാളം",
  mr: "मराठी",
  gu: "ગુજરાતી",
  bn: "বাংলা",
  ur: "اردو",
  ar: "العربية",
  he: "עברית",
  fr: "Français",
  de: "Deutsch",
  it: "Italiano",
  pt: "Português",
  nl: "Nederlands",
  pl: "Polski",
  ru: "Русский",
  uk: "Українська",
  tr: "Türkçe",
  th: "ไทย",
  vi: "Tiếng Việt",
  id: "Bahasa Indonesia",
  zh: "中文",
  ja: "日本語",
  ko: "한국어",
};

// The four languages the app is launching in. Translations for these are made
// first, from the highest-rated stories down.
export const LAUNCH_LANGUAGES = ["es", "hi", "te", "ta"];

// One narration voice per language, so every page of a language sounds the
// same and never drifts between voices when readers change their settings.
export const LANGUAGE_VOICES: Record<string, string> = {
  es: "honey",
  hi: "river",
  te: "sunny",
  ta: "storm",
  en: "honey",
};

export const DEFAULT_VOICE = "honey";

export function languageLabel(code: string | null | undefined): string {
  const key = String(code || "").toLowerCase();
  return LANGUAGE_LABELS[key] || key.toUpperCase();
}

export function voiceForLanguage(code: string | null | undefined): string {
  const key = String(code || "en").toLowerCase();
  return LANGUAGE_VOICES[key] || DEFAULT_VOICE;
}

// Status vocabulary, shared by the studio, the reader and the publish guard.
export const TRANSLATION_STATUS = {
  MACHINE: "machine",
  REVIEWED: "reviewed",
  PUBLISHED: "published",
} as const;

export function isPublishedStatus(status: string | null | undefined): boolean {
  return status === TRANSLATION_STATUS.PUBLISHED;
}