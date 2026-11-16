// The five languages a visitor can switch the site's interface into, in the
// order the switcher lists them. English is the original the site is written in;
// the other four are interface translations, so a family can move around the
// menus in the language they read at home.
export const SITE_LANGUAGES = [
  { id: "en", label: "English", native: "English", short: "EN" },
  { id: "es", label: "Spanish", native: "Español", short: "ES" },
  { id: "hi", label: "Hindi", native: "हिन्दी", short: "HI" },
  { id: "te", label: "Telugu", native: "తెలుగు", short: "TE" },
  { id: "ta", label: "Tamil", native: "தமிழ்", short: "TA" },
];

export const SITE_LANGUAGE_IDS = SITE_LANGUAGES.map((lang) => lang.id);

// Said in the switcher itself, under the list, so nobody expects more than the
// interface to change: the stories are translated title by title.
export const LANGUAGE_NOTE =
  "Menus, links and buttons switch to this language. Story text and page copy stay in English until that title is translated.";

const STORAGE_KEY = "accesslabs.siteLanguage";

export function isSiteLanguage(id) {
  return SITE_LANGUAGE_IDS.includes(id);
}

// A language saved on this device from an earlier visit, else English.
export function readSiteLanguage() {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    return isSiteLanguage(saved) ? saved : "en";
  } catch {
    return "en";
  }
}

export function writeSiteLanguage(id) {
  try {
    if (isSiteLanguage(id)) window.localStorage.setItem(STORAGE_KEY, id);
  } catch {
    /* a browser that blocks storage still switches the language for this visit */
  }
}

// Tell the browser and screen readers which language the page is in.
export function applyDocumentLanguage(id) {
  if (typeof document === "undefined") return;
  document.documentElement.lang = isSiteLanguage(id) ? id : "en";
}