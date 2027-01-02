// Allow-lists for child reader profiles. Deliberately short: a profile is a
// nickname, one picture from the book catalogue's own illustrations, and an age
// band that already exists in the Book data. There is nothing here that could
// hold an email, a full name, a photo, a birthday, a school or a location.
// The profile function and the badge function both import this module, so each
// list has exactly one definition.

// Family Plus, and a plan someone already pays for, allow four profiles.
// Free allows one and Reader allows two. A family that already has more keeps them.
export const MAX_PROFILES = 4;
export const NICKNAME_MAX = 24;

export function childProfileLimitForPlan(planName: string | null | undefined, paidUnresolved = false) {
  if (paidUnresolved && !planName) return MAX_PROFILES;
  const clean = String(planName || "")
    .replace(/\s*\(.*\)\s*$/, "")
    .trim()
    .toLowerCase();
  if (clean === "reader") return 2;
  if (clean === "family plus" || clean === "premium" || clean === "unlimited") return MAX_PROFILES;
  return 1;
}

// Pictures already printed in the catalogue (public covers). The child picks one
// of these — the app never accepts an upload.
export const CHILD_AVATARS = [
  { key: "ll01", url: "https://base44.app/api/apps/6a3249c8a143df5d4a35ec1f/files/mp/public/6a3249c8a143df5d4a35ec1f/60dc1d345_LL01_cover.png" },
  { key: "ll02", url: "https://base44.app/api/apps/6a3249c8a143df5d4a35ec1f/files/mp/public/6a3249c8a143df5d4a35ec1f/9a074f029_LL02_cover.png" },
  { key: "ll06", url: "https://base44.app/api/apps/6a3249c8a143df5d4a35ec1f/files/mp/public/6a3249c8a143df5d4a35ec1f/6c027843d_LL06_cover.png" },
  { key: "ll08", url: "https://base44.app/api/apps/6a3249c8a143df5d4a35ec1f/files/mp/public/6a3249c8a143df5d4a35ec1f/e393c3080_LL08_cover.png" },
  { key: "am106", url: "https://base44.app/api/apps/6a3249c8a143df5d4a35ec1f/files/mp/public/6a3249c8a143df5d4a35ec1f/984548ec5_106.png" },
  { key: "am099", url: "https://base44.app/api/apps/6a3249c8a143df5d4a35ec1f/files/mp/public/6a3249c8a143df5d4a35ec1f/06bd8f851_099.png" },
  { key: "am102", url: "https://base44.app/api/apps/6a3249c8a143df5d4a35ec1f/files/mp/public/6a3249c8a143df5d4a35ec1f/15505b974_102.png" },
  { key: "am109", url: "https://base44.app/api/apps/6a3249c8a143df5d4a35ec1f/files/mp/public/6a3249c8a143df5d4a35ec1f/8d29353fe_109.png" },
];

// The site-wide age bands (src/lib/ageBands.js), written as the same labels the
// rest of the app shows. A child profile picks one of these and nothing else.
export const AGE_BANDS = ["Ages 0–2", "Ages 3–5", "Ages 6–8", "Ages 9–12", "Ages 13+"];

// Profiles created before the standard bands hold one of the older strings; they
// still resolve to the band they sit in rather than becoming invalid.
const LEGACY_BAND_BY_LABEL: Record<string, string> = {
  "ages 0-3": "Ages 0–2",
  "ages 3-5": "Ages 3–5",
  "ages 5-8": "Ages 6–8",
  "ages 9-11": "Ages 9–12",
  "ages 10-13": "Ages 13+",
};

export function standardAgeBand(band: string) {
  if (!band) return "";
  if (AGE_BANDS.includes(band)) return band;
  return LEGACY_BAND_BY_LABEL[String(band).trim().toLowerCase()] || "";
}

// Values taken from strings that actually appear in Book.theme_tags.
export const PROFILE_VALUES = [
  "kindness",
  "courage",
  "patience",
  "empathy",
  "friendship",
  "sharing",
  "teamwork",
  "perseverance",
  "self-worth",
  "curiosity",
  "imagination",
  "responsibility",
];

// A value badge is earned once the profile has finished this many stories
// carrying that value.
export const VALUE_BADGE_THRESHOLD = 3;

export const avatarUrl = (key: string) =>
  (CHILD_AVATARS.find((a) => a.key === key) || CHILD_AVATARS[0]).url;

export function isAllowedAvatar(key: string) {
  return CHILD_AVATARS.some((a) => a.key === key);
}

export function isAllowedAgeBand(band: string) {
  return Boolean(standardAgeBand(band));
}

// Nickname: trimmed, 1-24 characters, and no address in it — the one free-text
// field on a profile must never become a place to type an email.
export function cleanNickname(raw: unknown) {
  const value = String(raw == null ? "" : raw).replace(/\s+/g, " ").trim();
  if (!value) return { error: "Please give the profile a nickname." };
  if (value.length > NICKNAME_MAX) {
    return { error: `A nickname can be up to ${NICKNAME_MAX} characters.` };
  }
  if (value.includes("@")) {
    return { error: "A nickname can't contain an email address." };
  }
  return { value };
}