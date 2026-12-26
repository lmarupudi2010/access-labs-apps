// The Telugu adult health book. The reader at /health-guide used an English
// title for a Telugu adult text. It stays on this site for adults, behind the
// grown-up check, and it stays off every children's page.
export const HEALTH_GUIDE_PATH = "/health-guide";
export const TELUGU_HEALTH_SLUG = "complete-health-and-fitness-guide-telugu";
export const TELUGU_HEALTH_TITLE = "సంపూర్ణ ఆరోగ్య మరియు ఫిట్‌నెస్ గైడ్";
export const ADULT_HEALTH_MIN_AGE = 18;
export const ADULT_SECTION_PATH = "/collections/ages-13-plus";

export function isTeluguAdultHealthBook(book) {
  return String(book?.slug || "")
    .trim()
    .toLowerCase() === TELUGU_HEALTH_SLUG;
}

export function withoutTeluguAdultHealth(books) {
  return (books || []).filter((book) => !isTeluguAdultHealthBook(book));
}

export function adultShelfOpen() {
  try {
    return sessionStorage.getItem("alabs-fiction-unlocked") === "1";
  } catch {
    return false;
  }
}
