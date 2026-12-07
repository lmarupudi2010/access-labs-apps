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
  return parse(row?.answers);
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