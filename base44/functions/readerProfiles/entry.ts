import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import {
  CHILD_AVATARS,
  AGE_BANDS,
  PROFILE_VALUES,
  MAX_PROFILES,
  childProfileLimitForPlan,
  cleanNickname,
  isAllowedAvatar,
  isAllowedAgeBand,
} from '../../shared/childProfile.ts';
import { subscriberPlan } from '../../shared/readCap.ts';
import { isLiveMembershipRow } from '../../shared/membershipLifecycle.js';

// Child reader profiles. A profile is a nickname, one picture from the book
// catalogue and an age band — there is no field that could hold an email, a
// full name, a photo, a birthday, a school or a location.
//
// Everything that touches a profile goes through here:
//   options   — the allow-lists the picker renders
//   create    — enforces the hard limit of MAX_PROFILES per parent
//   counts    — what a deletion would remove, for the confirmation dialog
//   delete    — removes the profile and ONLY records carrying its profileId
//   favourite — save / unsave a book for the profile
//   read      — that profile's favourites and badges (both admin-only RLS)
async function profileLimitFor(base44, user) {
  if (!user) return childProfileLimitForPlan('Free');
  const plan = await subscriberPlan(base44.asServiceRole, user);
  if (plan?.name) return childProfileLimitForPlan(plan.name);
  // A paid membership whose plan record cannot be named keeps the previous
  // four-profile limit, so an existing paid plan is not reduced.
  try {
    const subs = (await base44.asServiceRole.entities.UserSubscription.filter({ userId: user.id, status: 'active' })) || [];
    if (subs.some((row) => isLiveMembershipRow(row))) return MAX_PROFILES;
  } catch {
    /* no subscription rows */
  }
  return childProfileLimitForPlan('Free');
}

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth
      .me()
      .catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const action = String(body.action || '');
    const profiles = base44.asServiceRole.entities.ReaderProfile;

    if (action === 'options') {
      const limit = await profileLimitFor(base44, user);
      return Response.json({
        avatars: CHILD_AVATARS,
        ageBands: AGE_BANDS,
        values: PROFILE_VALUES,
        maxProfiles: limit,
      });
    }

    if (action === 'create') {
      const nick = cleanNickname(body.nickname);
      if (nick.error) return Response.json({ error: nick.error }, { status: 400 });
      const avatarKey = String(body.avatarKey || '');
      if (!isAllowedAvatar(avatarKey)) {
        return Response.json({ error: 'Please choose one of the pictures.' }, { status: 400 });
      }
      const ageBand = String(body.ageBand || '');
      if (!isAllowedAgeBand(ageBand)) {
        return Response.json({ error: 'Please choose an age band.' }, { status: 400 });
      }

      const mine = await profiles.filter({ parentUserId: user.id });
      const limit = await profileLimitFor(base44, user);
      // A family that already has more profiles than the plan allows keeps them.
      // The limit only stops a new profile.
      if ((mine || []).length >= limit) {
        return Response.json({ error: `You can have up to ${limit} child profile${limit === 1 ? '' : 's'}.` }, { status: 400 });
      }

      const profile = await profiles.create({
        nickname: nick.value,
        avatarKey,
        ageBand,
        parentUserId: user.id,
        createdAt: new Date().toISOString(),
      });
      return Response.json({ ok: true, profile });
    }

    // Every other action names one profile: it must belong to the caller.
    const profileId = String(body.profileId || '');
    if (!profileId) return Response.json({ error: 'profileId is required' }, { status: 400 });
    const profile = await profiles
      .get(profileId)
      .catch((e) => (e.status === 404 ? null : Promise.reject(e)));
    if (!profile || (profile.parentUserId !== user.id && user.role !== 'admin')) {
      return Response.json({ error: 'Profile not found' }, { status: 404 });
    }

    const { ReadingProgress, ReadingSession, FinishedBook, ProfileFavourite, ProfileBadge, ReadingActivity, WeeklySummary } =
      base44.asServiceRole.entities;

    if (action === 'counts') {
      const [progress, sessions, finished, favourites, badges] = await Promise.all([
        ReadingProgress.count({ profileId }),
        ReadingSession.count({ profileId }),
        FinishedBook.count({ profileId }),
        ProfileFavourite.count({ profileId }),
        ProfileBadge.count({ profileId }),
      ]);
      return Response.json({ ok: true, counts: { progress, sessions, finished, favourites, badges } });
    }

    if (action === 'delete') {
      const [progress, sessions, finished, favourites, badges] = await Promise.all([
        ReadingProgress.count({ profileId }),
        ReadingSession.count({ profileId }),
        FinishedBook.count({ profileId }),
        ProfileFavourite.count({ profileId }),
        ProfileBadge.count({ profileId }),
      ]);

      // Only records pointing at THIS profileId are removed. Nothing else.
      await Promise.all([
        ReadingProgress.deleteMany({ profileId }),
        ReadingSession.deleteMany({ profileId }),
        FinishedBook.deleteMany({ profileId }),
        ProfileFavourite.deleteMany({ profileId }),
        ProfileBadge.deleteMany({ profileId }),
        // This child's reading-time rows and week summaries belong to the
        // profile too; without this they would outlive it.
        ReadingActivity.deleteMany({ profileId }),
        WeeklySummary.deleteMany({ profileId }),
      ]);
      await profiles.delete(profileId);

      return Response.json({
        ok: true,
        deleted: { progress, sessions, finished, favourites, badges },
      });
    }

    if (action === 'favourite') {
      const bookId = String(body.bookId || '');
      if (!bookId) return Response.json({ error: 'bookId is required' }, { status: 400 });
      const book = await base44.asServiceRole.entities.Book.get(bookId).catch((e) =>
        e.status === 404 ? null : Promise.reject(e)
      );
      if (!book) return Response.json({ error: 'Book not found' }, { status: 404 });

      const saved = body.saved !== false;
      if (saved) {
        const existing = await ProfileFavourite.filter({ profileId, bookId });
        if (!existing || existing.length === 0) {
          await ProfileFavourite.create({ profileId, bookId, createdAt: new Date().toISOString() });
        }
      } else {
        await ProfileFavourite.deleteMany({ profileId, bookId });
      }
      const list = await ProfileFavourite.filter({ profileId });
      return Response.json({ ok: true, favourites: (list || []).map((f) => f.bookId) });
    }

    // The reading level placed by the placement check, or changed by the parent.
    if (action === 'setLevel') {
      const raw = body.level;
      const level = raw === null || raw === '' ? null : Math.round(Number(raw));
      if (level !== null && (!Number.isFinite(level) || level < 1 || level > 12)) {
        return Response.json({ error: 'A reading level is 1 to 12.' }, { status: 400 });
      }
      const updated = await profiles.update(profileId, {
        reading_level: level,
        placed_on: level === null ? null : new Date().toISOString().slice(0, 10),
      });
      return Response.json({ ok: true, profile: updated });
    }

    // The child's daily reading goal, chosen by the parent in the dashboard.
    // Minutes are real: they come from the ReadingActivity rows the reader ticks.
    if (action === 'setGoal') {
      const minutes = Math.round(Number(body.minutes));
      if (!Number.isFinite(minutes) || minutes < 5 || minutes > 60) {
        return Response.json({ error: 'A daily goal is 5 to 60 minutes.' }, { status: 400 });
      }
      const updated = await profiles.update(profileId, { dailyGoalMinutes: minutes });
      return Response.json({ ok: true, profile: updated });
    }

    if (action === 'read') {
      const [badges, favs] = await Promise.all([
        ProfileBadge.filter({ profileId }),
        ProfileFavourite.filter({ profileId }),
      ]);
      return Response.json({
        ok: true,
        badges: (badges || []).sort((a, b) => String(a.earnedAt).localeCompare(String(b.earnedAt))),
        favourites: (favs || []).map((f) => f.bookId),
      });
    }

    return Response.json({ error: 'Unknown action' }, { status: 400 });
  } catch (error) {
    console.log('readerProfiles failed:', error.message);
    return Response.json({ error: error.message }, { status: 500 });
  }
}