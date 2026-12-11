// What the reader's Read-for-Me player can play for a book.
//
// Two kinds of audio reach a page:
//   - recorded: narration stored on the page itself (BookPage.narrationUrl, the
//     book's own voice). One track per page, so playback follows the pages.
//   - on demand: every other page of a story is read aloud when it is opened,
//     by narration the server generates for an entitled reader
//     (generateReadAlongNarration, which checks access itself) or, failing
//     that, by the device's own voice.
//
// A printable (coloring or activity book) and a book with read-along switched
// off have neither, and show no player.
//
// Plain JavaScript with no imports, so the Deno functions and node:test both
// load it.

const PRINTABLE_TYPES = ["coloring book", "activity/workbook"];

function isAudioUrl(value) {
  const url = String(value || "").trim();
  if (!/^https:\/\//i.test(url)) return false;
  try {
    return Boolean(new URL(url).hostname);
  } catch {
    return false;
  }
}

function storyPageNumber(page) {
  const number = Number(page?.pageNumber);
  return Number.isInteger(number) && number > 0 ? number : null;
}

function hasText(page) {
  return String(page?.pageText || "").replace(/<[^>]*>/g, " ").trim().length > 0;
}

// Whether a book is read aloud at all: a story with read-along on. Printables
// are drawn and printed, never narrated.
export function isNarratableBook(book) {
  if (!book) return false;
  if (book.readAlongEnabled === false) return false;
  if (PRINTABLE_TYPES.includes(String(book.bookType || "").trim().toLowerCase())) return false;
  if (String(book.category || "").trim().toLowerCase() === "coloring book") return false;
  return true;
}

function summarise(tracks, storyPages, onDemand, serverVoice) {
  return {
    available: tracks.length > 0 || (onDemand && storyPages > 0),
    // Recorded tracks for every story page: nothing is generated on the way.
    pageSynced: tracks.length > 0 && tracks.length === storyPages,
    onDemand: onDemand && storyPages > 0,
    serverVoice: onDemand && serverVoice,
    pagesWithAudio: tracks.length,
    storyPages,
    tracks,
  };
}

// The book's recorded tracks, one per story page that has its own recording,
// in page order, plus whether the other pages can be read aloud on demand.
// Chunk pages (pageNumber 0 and below) hold the HTML edition and are never a
// track.
export function buildReadForMeAudio(pages, book = null) {
  const story = (Array.isArray(pages) ? pages : []).filter((page) => storyPageNumber(page) !== null);
  const seen = new Set();
  const tracks = [];
  for (const page of story) {
    const pageNumber = storyPageNumber(page);
    if (seen.has(pageNumber) || !isAudioUrl(page.narrationUrl)) continue;
    seen.add(pageNumber);
    const durationMs = Number(page.durationMs);
    tracks.push({
      pageNumber,
      url: String(page.narrationUrl).trim(),
      durationMs: Number.isFinite(durationMs) && durationMs > 0 ? durationMs : null,
    });
  }
  tracks.sort((a, b) => a.pageNumber - b.pageNumber);
  const storyPages = new Set(story.map(storyPageNumber)).size;
  const narratable = isNarratableBook(book);
  // Recordings on a printable are not narration of a story; nothing plays.
  const kept = narratable ? tracks : [];
  return summarise(kept, storyPages, narratable && story.some(hasText), true);
}

export const NO_READ_FOR_ME_AUDIO = Object.freeze({
  available: false,
  pageSynced: false,
  onDemand: false,
  serverVoice: false,
  pagesWithAudio: 0,
  storyPages: 0,
  tracks: Object.freeze([]),
});

// The audio a reader may hear is the audio of the pages they may read: a sample
// keeps the tracks of its own pages and drops the rest.
export function limitReadForMeAudio(audio, pages) {
  const allowed = new Set(
    (Array.isArray(pages) ? pages : []).map(storyPageNumber).filter((n) => n !== null)
  );
  const tracks = (audio?.tracks || []).filter((track) => allowed.has(track.pageNumber));
  // A sample reader holds no entitlement, so the server will not generate
  // narration for them; the rest of the sample is read by the device's voice.
  return summarise(tracks, allowed.size, !!audio?.onDemand, false);
}

// Who hears what, the same rule as the book's PDF and pages: an entitled reader
// gets every track and server narration, an approved sample (its pages already
// chosen by the server) gets the tracks of those pages only, and anyone else
// gets nothing.
export function readForMeAudioForReader(audio, { entitled = false, samplePages = null } = {}) {
  if (entitled) return audio && Array.isArray(audio.tracks) ? audio : NO_READ_FOR_ME_AUDIO;
  if (Array.isArray(samplePages)) return limitReadForMeAudio(audio, samplePages);
  return NO_READ_FOR_ME_AUDIO;
}

// The recorded track for the page on screen, or null when that page is read
// on demand (or has no audio).
export function trackForPage(audio, pageNumber) {
  if (!audio?.available) return null;
  return (audio.tracks || []).find((track) => track.pageNumber === Number(pageNumber)) || null;
}
