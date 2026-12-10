// The play-next queue for Listen mode: the books a family lined up to hear one
// after another. It lives on this device, so a queue survives a reload and needs
// no account. Each entry is a small snapshot (title, cover, age, length) so the
// queue draws without loading the books again.

const KEY = "accesslabs:listen-queue";
const MAX_ITEMS = 40;

export function readQueue() {
  try {
    const raw = JSON.parse(window.localStorage.getItem(KEY) || "[]");
    return Array.isArray(raw) ? raw.filter((row) => row && row.id) : [];
  } catch {
    return [];
  }
}

function write(items) {
  const next = (items || []).slice(0, MAX_ITEMS);
  try {
    window.localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // Storage blocked: the queue still holds for this visit.
  }
  return next;
}

export function queueEntry(book) {
  return {
    id: book.id,
    slug: book.slug || "",
    title: book.title || "Untitled",
    coverImageUrl: book.coverImageUrl || "",
    ageRange: book.ageRange || "",
    pageCount: Number(book.pageCount) || 0,
  };
}

export function addToQueue(book) {
  const items = readQueue();
  if (!book?.id || items.some((row) => row.id === book.id)) return items;
  return write([...items, queueEntry(book)]);
}

export function removeFromQueue(id) {
  return write(readQueue().filter((row) => row.id !== id));
}

export function moveInQueue(id, direction) {
  const items = readQueue();
  const at = items.findIndex((row) => row.id === id);
  const to = at + direction;
  if (at < 0 || to < 0 || to >= items.length) return items;
  const next = items.slice();
  const held = next[at];
  next[at] = next[to];
  next[to] = held;
  return write(next);
}

export function clearQueue() {
  return write([]);
}

// Where one book's Listen mode opens.
export function listenPath(book) {
  const slug = book?.slug || book?.id || "";
  return slug ? `/listen/play/${slug}` : "/listen";
}

// One book's Listen mode, still inside the queue: finishing it hands straight on
// to whatever is queued behind it.
export function queuePath(book) {
  const path = listenPath(book);
  return path === "/listen" ? path : `${path}?queue=1`;
}

// The queue's own first book, with the flag that makes it hand on to the next.
export function queueStartPath(items) {
  const first = (items || [])[0];
  return first ? queuePath(first) : "/listen";
}