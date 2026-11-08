// Allow-lists for child reader profiles. Deliberately short: a profile is a
// nickname, one picture from the book catalogue's own illustrations, and an age
// band that already exists in the Book data. There is nothing here that could
// hold an email, a full name, a photo, a birthday, a school or a location.
// The profile function and the badge function both import this module, so each
// list has exactly one definition.

export const MAX_PROFILES = 4;
export const NICKNAME_MAX = 24;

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

// Exact strings that already appear in Book.ageRange — no new scale is invented.
export const AGE_BANDS = ["Ages 0-3", "Ages 3-5", "Ages 5-8", "Ages 9-11", "Ages 10-13"];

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
  return AGE_BANDS.includes(band);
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