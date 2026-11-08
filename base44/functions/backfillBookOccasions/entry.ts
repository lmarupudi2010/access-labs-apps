import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { internalError } from '../../shared/internalError.ts';

// Tags books with the occasions their own record genuinely supports. Nothing is
// inferred from a series, a cover or a hunch: a tag is only written when the
// title or the book's own description says it. Books with no matching words are
// left with an empty list rather than a guess.
//
//   {}            tag every published book
//   { ids: [] }   tag just those records (an admin correcting one book)
const RULES = [
  {
    key: 'birthday',
    test: /\bbirthdays?\b/i,
  },
  {
    key: 'first-day-of-school',
    test: /first day of school|first day at school|starting school|starts school|new school year|first-day nerves/i,
  },
  {
    key: 'bedtime',
    test: /\bbedtime\b|good ?night|slumber|sleepy|cannot sleep|can’t sleep|can't sleep|fall(ing)? asleep|drift(s|ed)? (off )?to sleep/i,
  },
  {
    key: 'new-sibling',
    test: /new baby|new sibling|baby brother|baby sister|big brother|big sister|new arrival|becomes a big/i,
  },
];

function plainText(book: any) {
  return [book?.title, book?.short_description, book?.description, book?.long_description]
    .filter(Boolean)
    .join(' \n ')
    .replace(/<[^>]*>/g, ' ');
}

function occasionsFor(book: any) {
  const text = plainText(book);
  return RULES.filter((rule) => rule.test.test(text)).map((rule) => rule.key);
}

export default async function (req: Request) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.role !== 'admin') return Response.json({ error: 'Forbidden' }, { status: 403 });

    const body = await req.json().catch(() => ({}));
    const db = base44.asServiceRole;
    const books = Array.isArray(body.ids) && body.ids.length
      ? await db.entities.Book.filter({ id: { $in: body.ids.slice(0, 200) } }).catch(() => [])
      : (await db.entities.Book.list('title', 500).catch(() => [])) || [];

    const counts: Record<string, number> = {};
    const changes: any[] = [];
    for (const book of books) {
      const occasions = occasionsFor(book);
      occasions.forEach((key) => {
        counts[key] = (counts[key] || 0) + 1;
      });
      const before = Array.isArray(book.occasions) ? book.occasions : [];
      const same = before.length === occasions.length && before.every((key: string) => occasions.includes(key));
      if (!same) changes.push({ id: book.id, occasions });
    }

    // Different value per record, so one call for the whole set.
    if (changes.length) await db.entities.Book.bulkUpdate(changes);

    console.log('backfillBookOccasions', { scanned: books.length, updated: changes.length, counts });
    return Response.json({ ok: true, scanned: books.length, updated: changes.length, counts });
  } catch (error) {
    console.error('backfillBookOccasions failed', error);
    return internalError(error, 'backfillBookOccasions');
  }
}