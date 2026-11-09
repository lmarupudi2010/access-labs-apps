import { base44 } from "@/api/base44Client";

// Per-user profile + consent CRUD. Both entities are owner-scoped via RLS
// (data.userId === user.id), so a user can only read/write their own records.
// `ensure*` helpers create a record on first access so the rest of the app can
// assume one always exists for an authenticated user.

export async function getUserProfile(userId) {
  if (!userId) return null;
  try {
    const rows = await base44.entities.UserProfile.filter({ userId });
    return rows[0] || null;
  } catch {
    return null;
  }
}

export async function ensureUserProfile(userId, defaults = {}) {
  if (!userId) return null;
  const existing = await getUserProfile(userId);
  if (existing) return existing;
  try {
    return await base44.entities.UserProfile.create({
      userId,
      displayName: defaults.displayName || "",
      avatarUrl: defaults.avatarUrl || "",
      ageGroup: defaults.ageGroup || "",
      readingLevel: defaults.readingLevel || "",
      favoriteCategories: defaults.favoriteCategories || [],
      interests: defaults.interests || [],
      readingGoalType: defaults.readingGoalType || "none",
      readingGoalValue: defaults.readingGoalValue || 0,
      notifications: defaults.notifications !== false,
      // The weekly summary is on by default, with the parent's own time zone
      // filled in from their browser on first visit.
      summaryEmailEnabled: defaults.summaryEmailEnabled !== false,
      summaryFrequency: defaults.summaryFrequency || "weekly",
      timeZone: defaults.timeZone || "",
      onboardingCompleted: !!defaults.onboardingCompleted,
    });
  } catch {
    // likely a concurrent create (unique userId) — fetch the winner
    return await getUserProfile(userId);
  }
}

export async function updateUserProfile(id, data) {
  return await base44.entities.UserProfile.update(id, data);
}

export async function getUserConsent(userId) {
  if (!userId) return null;
  try {
    const rows = await base44.entities.UserConsent.filter({ userId });
    return rows[0] || null;
  } catch {
    return null;
  }
}

export async function ensureUserConsent(userId, defaults = {}) {
  if (!userId) return null;
  const existing = await getUserConsent(userId);
  if (existing) return existing;
  try {
    return await base44.entities.UserConsent.create({
      userId,
      newsletterOptIn: !!defaults.newsletterOptIn,
      termsAcceptedAt: defaults.termsAcceptedAt || new Date().toISOString(),
      privacyAcceptedAt: defaults.privacyAcceptedAt || new Date().toISOString(),
    });
  } catch {
    return await getUserConsent(userId);
  }
}

export async function updateUserConsent(id, data) {
  return await base44.entities.UserConsent.update(id, data);
}