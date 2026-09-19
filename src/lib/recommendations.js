// Lightweight, client-side recommendation engine.
// Records the themes of books/printables a visitor has viewed (localStorage)
// and suggests other published items whose themes overlap the visitor's top
// interests, excluding items already viewed.

const KEY = "al_recs_v1";
const MAX_HISTORY = 60;

function parseThemes(themes) {
  return String(themes || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

function read() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { views: [] };
    const data = JSON.parse(raw);
    if (!data || !Array.isArray(data.views)) return { views: [] };
    return data;
  } catch {
    return { views: [] };
  }
}

function write(data) {
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
  } catch {}
}

// Record that the visitor viewed an item; dedupes by type+id and caps history.
export function recordView(type, id, themes) {
  if (!type || !id) return;
  const data = read();
  const tags = parseThemes(themes);
  data.views = data.views.filter((v) => !(v.type === type && v.id === id));
  data.views.unshift({ type, id, themes: tags, t: Date.now() });
  if (data.views.length > MAX_HISTORY) data.views = data.views.slice(0, MAX_HISTORY);
  write(data);
}

export function hasInteractions() {
  return read().views.length > 0;
}

function getViewedIds(type) {
  return new Set(read().views.filter((v) => v.type === type).map((v) => v.id));
}

// Returns the visitor's most-seen themes, most frequent first.
export function getTopThemes(limit = 8) {
  const counts = {};
  read().views.forEach((v) => {
    v.themes.forEach((t) => {
      counts[t] = (counts[t] || 0) + 1;
    });
  });
  return Object.entries(counts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([t]) => t);
}

// Score an item by how strongly its themes overlap the visitor's top themes.
function scoreThemes(themesStr, topThemes) {
  const tags = parseThemes(themesStr);
  if (!tags.length) return 0;
  let s = 0;
  topThemes.forEach((t, idx) => {
    if (tags.includes(t)) s += topThemes.length - idx; // earlier = stronger
  });
  return s;
}

// Returns up to `limit` recommendations as { type, item }, mixing books &
// printables, ranked by theme overlap and excluding already-viewed items.
export function getRecommendations(books, printables, limit = 4) {
  const topThemes = getTopThemes();
  if (topThemes.length === 0) return [];

  const viewedBooks = getViewedIds("Book");
  const viewedPrintables = getViewedIds("Printable");

  const bookHits = (books || [])
    .filter((b) => b.isPublished !== false)
    .map((b) => ({ type: "Book", item: b, score: scoreThemes(b.themes, topThemes) }))
    .filter((r) => r.score > 0 && !viewedBooks.has(r.item.id));

  const printableHits = (printables || [])
    .filter((p) => p.isPublished !== false)
    .map((p) => ({ type: "Printable", item: p, score: scoreThemes(p.themes, topThemes) }))
    .filter((r) => r.score > 0 && !viewedPrintables.has(r.item.id));

  return [...bookHits, ...printableHits]
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}