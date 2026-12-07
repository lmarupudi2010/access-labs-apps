import { base44 } from "@/api/base44Client";

// A reader's answers to a book's thinking questions. Signed in, they are kept on
// the reader's own record so they survive a change of device; a guest's answers
// stay in this browser only, and are never sent anywhere.

const localKey = (bookId) => `discussion-answers:${bookId}`;

function parse(raw) {
  try {
    const value = JSON.parse(raw || "{}");
    return value && typeof value === "object" && !Array.isArray(value) ? value : {};
  } catch {
    return {};
  }
}

function readLocal(bookId) {
  if (typeof window === "undefined") return {};
  try {
    return parse(window.localStorage.getItem(localKey(bookId)));
  } catch {
    return {};
  }
}

function writeLocal(bookId, answers) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(localKey(bookId), JSON.stringify(answers));
  } catch {
    // A browser that refuses storage still keeps the answers on screen.
  }
}

function clearLocal(bookId) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(localKey(bookId));
  } catch {
    // Nothing to clear when the browser refuses storage.
  }
}

export const parseAnswers = parse;

// How much of a book's questions this reader has worked through. Used by the
// quiz and by the reader's progress list, so both count the same way.
export function countAnswers(answers, total) {
  const entries = Object.values(answers || {});
  return {
    answered: entries.filter((entry) => String(entry?.text || "").trim()).length,
    checked: entries.filter((entry) => entry?.checked).length,
    total,
  };
}

async function findRow(bookId, userId) {
  const page = await base44.entities.DiscussionAnswer.filter(
    { bookId, userId },
    { limit: 1 }
  );
  const rows = page?.items || (Array.isArray(page) ? page : []);
  return rows[0] || null;
}

export async function loadDiscussionAnswers(bookId, userId) {
  if (!userId) return readLocal(bookId);
  const row = await findRow(bookId, userId);
  if (row) return parse(row.answers);

  // The account has no answers for this book yet. Anything written in this
  // browser before signing in becomes the reader's own record, so their work
  // is kept in the database from then on rather than stranded on one device.
  const local = readLocal(bookId);
  if (Object.keys(local).length) {
    await saveDiscussionAnswers(bookId, userId, local).catch(() => {});
    clearLocal(bookId);
    return local;
  }
  return {};
}

export async function saveDiscussionAnswers(bookId, userId, answers) {
  const payload = JSON.stringify(answers || {});
  if (!userId) {
    writeLocal(bookId, answers || {});
    return;
  }
  const updatedAt = new Date().toISOString();
  const row = await findRow(bookId, userId);
  if (row) {
    await base44.entities.DiscussionAnswer.update(row.id, { answers: payload, updatedAt });
  } else {
    await base44.entities.DiscussionAnswer.create({ bookId, userId, answers: payload, updatedAt });
  }
}