import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { internalError } from '../../shared/internalError.ts';

// "Delete my data" — removes every record the signed-in parent owns.
//
// Runs with the service role because several of the records a parent owns are
// not deletable from the browser at all (ProfileBadge, ProfileFavourite,
// WeeklySummary, Classroom and the phonics passes are admin-write only). The
// caller is never trusted for scope: every query is built from the id of the
// account that is signed in, never from the request body.
//
// What is deliberately kept, and reported back to the parent: payment and
// purchase records (tax and accounting), membership and subscription records,
// book licences bought, and gift orders already sent. The sign-in account
// itself is a platform user record, which an app cannot delete on its own.
export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    // Destructive and irreversible: the caller has to say it means it, so a
    // stray invocation can never empty an account.
    const body = await req.json().catch(() => ({}));
    if (body?.confirm !== true) {
      return Response.json({ error: 'confirmation_required' }, { status: 400 });
    }

    const db = base44.asServiceRole.entities;
    const uid = user.id;
    const email = String(user.email || '').trim();
    // Email-keyed records may hold the address as typed or lowercased.
    const emails = [...new Set([email, email.toLowerCase()].filter(Boolean))];

    // Owned parents: children, classrooms and uploads are found first, so the
    // records that hang off them can be removed before them.
    const [profiles, classrooms, storybooks] = await Promise.all([
      db.ReaderProfile.filter({ parentUserId: uid }),
      db.Classroom.filter({ teacherUserId: uid }),
      db.Storybook.filter({ ownerId: uid }),
    ]);
    const profileIds = (profiles || []).map((p) => p.id).filter(Boolean);
    const classroomIds = (classrooms || []).map((c) => c.id).filter(Boolean);
    const uploads = (storybooks || []).filter((b) => b.isCatalog !== true);

    const deleted = [];
    const wipe = async (label, entity, query) => {
      const res = await db[entity].deleteMany(query);
      const count = Number(res?.deleted) || 0;
      if (count <= 0) return;
      // Two queries can feed one line (a child's finished books and the
      // parent's own), so the summary shows one row per kind of record.
      const row = deleted.find((d) => d.label === label);
      if (row) row.count += count;
      else deleted.push({ label, count });
    };

    // A child profile's own history.
    if (profileIds.length) {
      const inProfiles = { $in: profileIds };
      await wipe('Badges your children earned', 'ProfileBadge', { profileId: inProfiles });
      await wipe('Books saved as favourites', 'ProfileFavourite', { profileId: inProfiles });
      await wipe('Finished books', 'FinishedBook', { profileId: inProfiles });
    }

    // Reading history and settings.
    await wipe('Reading progress', 'ReadingProgress', { userId: uid });
    await wipe('Reading activity', 'ReadingActivity', { userId: uid });
    await wipe('Scheduled reading sessions', 'ReadingSession', { userId: uid });
    await wipe('Reader settings', 'ReaderPreference', { userId: uid });
    await wipe('Quiz results', 'QuizResult', { userId: uid });
    await wipe('Learn to Read progress', 'PhonicsProgress', { userId: uid });
    await wipe('Learn to Read passes', 'PhonicsPass', { userId: uid });
    await wipe('Weekly reading summaries', 'WeeklySummary', { parentUserId: uid });
    await wipe('Discussion answers', 'DiscussionAnswer', { userId: uid });
    await wipe('Book view events', 'BookReadEvent', { userId: uid });
    await wipe('Badges on your account', 'Badge', { userId: uid });
    await wipe('Finished books', 'FinishedBook', { created_by_id: uid });

    // Recordings, uploads and saved work.
    await wipe('Your voice recordings', 'UserBookRecording', { user_id: uid });
    if (uploads.length) {
      await wipe('Pages of your uploaded storybooks', 'StorybookPage', { storybookId: { $in: uploads.map((b) => b.id) } });
      await wipe('Your uploaded storybooks', 'Storybook', { ownerId: uid, isCatalog: { $ne: true } });
    }
    await wipe('Saved printables', 'UserPrintable', { created_by_id: uid });
    await wipe('Sick-day plans', 'SickDayPlan', { created_by_id: uid });

    // Words you put on the site.
    await wipe('Reviews you wrote', 'Review', { user_id: uid });
    if (emails.length) {
      await wipe('Review reports you sent', 'ReviewReport', { reported_by_email: { $in: emails } });
      await wipe('Newsletter and email sign-ups', 'NewsletterSubscriber', { email: { $in: emails } });
      await wipe('Printable and bookplate sign-ups', 'Subscriber', { email: { $in: emails } });
      await wipe('Safety alert sign-ups', 'SafetyAlertSignup', { email: { $in: emails } });
      await wipe('Plan and app waitlist sign-ups', 'WaitlistSignup', { email: { $in: emails } });
      await wipe('App waitlist sign-ups', 'AppWaitlist', { email: { $in: emails } });
    }

    // A teacher's own classroom, before the class itself.
    if (classroomIds.length) {
      await wipe('Class pupils', 'ClassroomStudent', { classroomId: { $in: classroomIds } });
      await wipe('Class assignments', 'ClassroomAssignment', { classroomId: { $in: classroomIds } });
      await wipe('Your classrooms', 'Classroom', { teacherUserId: uid });
    }

    // The account's own profile records.
    await wipe('Child reading profiles', 'ReaderProfile', { parentUserId: uid });
    await wipe('Your parent profile', 'UserProfile', { userId: uid });
    await wipe('Your consent record', 'UserConsent', { userId: uid });
    await wipe('Your parent-zone PIN', 'ParentZonePin', { userId: uid });

    // Kept on purpose, with the reason the parent is shown.
    const countOf = (entity, query) => db[entity].count(query).catch(() => 0);
    const [receipts, bookPurchases, memberships, subscriptions, licences, gifts] = await Promise.all([
      countOf('Base44Purchase', { appUserId: uid }),
      emails.length ? countOf('BookPurchase', { user_email: { $in: emails } }) : 0,
      emails.length ? countOf('ClubMember', { user_email: { $in: emails } }) : 0,
      countOf('UserSubscription', { userId: uid }),
      countOf('BookEntitlement', { userId: uid }),
      countOf('GiftOrder', { buyerUserId: uid }),
    ]);
    const kept = [];
    if (receipts + bookPurchases > 0) {
      kept.push({ label: 'Purchase and payment receipts', count: receipts + bookPurchases, reason: 'Tax and accounting law requires these to be kept.' });
    }
    if (memberships + subscriptions > 0) {
      kept.push({ label: 'Your membership record', count: memberships + subscriptions, reason: 'It records what you paid for, and the membership runs until it is cancelled.' });
    }
    if (licences > 0) {
      kept.push({ label: 'Book licences you bought', count: licences, reason: 'They are your right to read the books you paid for.' });
    }
    if (gifts > 0) {
      kept.push({ label: 'Gift orders you sent', count: gifts, reason: 'The person you sent it to may still hold the gift.' });
    }

    return Response.json({
      deleted,
      kept,
      // Whether storybooks or recordings were removed, so the parent is told
      // plainly that the files behind them stay in the site's file storage,
      // which the app has no call to delete through.
      files: {
        storybooks: uploads.length,
        recordings: deleted.find((d) => d.label === 'Your voice recordings')?.count || 0,
      },
    });
  } catch (error) {
    return internalError(error, 'deleteMyData');
  }
}