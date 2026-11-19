import { base44 } from "@/api/base44Client";

// Child reader profiles. A profile is a nickname, one picture from the book
// catalogue and an age band — nothing else. Every write (profile, favourite,
// badge) goes through the readerProfiles / awardProfileBadges functions, so the
// four-profile limit and the ownership checks hold on the server.

const KEY = "al_reader_profile_active";

// Which profile the reader is currently wearing. The switcher only trusts this
// id while it matches one of the signed-in parent's own profiles.
export function getActiveProfileId() {
  try {
    return localStorage.getItem(KEY) || null;
  } catch {
    return null;
  }
}

export function setActiveProfileId(profileId) {
  try {
    if (profileId) localStorage.setItem(KEY, profileId);
    else localStorage.removeItem(KEY);
  } catch {
    /* private mode — the choice then lasts for this page only */
  }
}

export async function callProfiles(action, payload = {}) {
  try {
    const res = await base44.functions.invoke("readerProfiles", { action, ...payload });
    return res?.data || {};
  } catch (error) {
    const data = (error && error.response && error.response.data) || {};
    throw Object.assign(new Error(data.error || "Something went wrong. Please try again."), {
      code: data.error,
    });
  }
}

// Recomputes a profile's badges from its records. Safe to call repeatedly.
export async function awardProfileBadges(profileId) {
  if (!profileId) return { newlyEarned: [], badges: [] };
  try {
    const res = await base44.functions.invoke("awardProfileBadges", { profileId });
    return res?.data || { newlyEarned: [], badges: [] };
  } catch {
    return { newlyEarned: [], badges: [] };
  }
}

let optionsPromise = null;
// The allow-lists live on the server: avatars are catalogue illustrations,
// age bands are existing Book.ageRange strings.
export function loadProfileOptions() {
  if (!optionsPromise) {
    optionsPromise = callProfiles("options").catch(() => ({
      avatars: [],
      ageBands: [],
      values: [],
      maxProfiles: 4,
    }));
  }
  return optionsPromise;
}

export async function listProfiles() {
  const page = await base44.entities.ReaderProfile.filter({}, { sort: "created_date", limit: 10 });
  return page?.items ?? (Array.isArray(page) ? page : []);
}

// The profile the parent is reading as: the stored choice when it is still one
// of their own profiles, otherwise their first profile.
export function pickActiveProfile(profiles) {
  const list = profiles || [];
  const stored = getActiveProfileId();
  return list.find((p) => p.id === stored) || list[0] || null;
}

// "Ages 5-8" -> [5, 8]
export function bandRange(band) {
  const match = String(band || "").match(/(\d+)\s*[-\u2013]\s*(\d+)/);
  return match ? [Number(match[1]), Number(match[2])] : null;
}

function bookRange(book) {
  const min = Number(book?.age_min);
  const max = Number(book?.age_max);
  if (Number.isFinite(min) && Number.isFinite(max) && max > 0) return [min, max];
  const match = String(book?.ageRange || "").match(/(\d+)\s*[-\u2013]\s*(\d+)/);
  return match ? [Number(match[1]), Number(match[2])] : null;
}

// A book suits a band when the two age ranges overlap at all.
export function matchesBand(book, band) {
  const want = bandRange(band);
  const have = bookRange(book);
  if (!want || !have) return false;
  return have[0] <= want[1] && have[1] >= want[0];
}

export const PROFILE_DELETED_MESSAGE = "Profile and reading history deleted.";