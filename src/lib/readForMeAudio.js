// Frontend side of base44/shared/readForMeAudio.js. The server sends the
// manifest with the reader content (readForMeAudio): recorded tracks, one per
// page, and whether the other pages are read aloud on demand. A copy downloaded
// before the manifest existed carries only its pages, so the same tracks are
// rebuilt from them. Keep the track rules in step with the server copy.

function isAudioUrl(value) {
  return /^https:\/\/[^/\s]+/i.test(String(value || "").trim());
}

function storyPageNumber(page) {
  const number = Number(page?.pageNumber);
  return Number.isInteger(number) && number > 0 ? number : null;
}

function hasText(page) {
  return String(page?.pageText || "").replace(/<[^>]*>/g, " ").trim().length > 0;
}

export function readForMeAudioOf(content) {
  const sent = content?.readForMeAudio;
  if (sent && Array.isArray(sent.tracks)) {
    const tracks = sent.tracks.filter((track) => storyPageNumber(track) !== null && isAudioUrl(track.url));
    const onDemand = !!sent.onDemand;
    return {
      ...sent,
      available: tracks.length > 0 || onDemand,
      onDemand,
      serverVoice: onDemand && !!sent.serverVoice,
      tracks,
    };
  }
  const story = (content?.pages || []).filter((page) => storyPageNumber(page) !== null);
  const seen = new Set();
  const tracks = [];
  for (const page of story) {
    const pageNumber = storyPageNumber(page);
    if (seen.has(pageNumber) || !isAudioUrl(page.narrationUrl)) continue;
    seen.add(pageNumber);
    tracks.push({ pageNumber, url: String(page.narrationUrl).trim(), durationMs: Number(page.durationMs) || null });
  }
  tracks.sort((a, b) => a.pageNumber - b.pageNumber);
  const storyPages = new Set(story.map(storyPageNumber)).size;
  const onDemand = story.some(hasText);
  return {
    available: tracks.length > 0 || onDemand,
    pageSynced: tracks.length > 0 && tracks.length === storyPages,
    onDemand,
    serverVoice: onDemand && !content?.halfPreview,
    pagesWithAudio: tracks.length,
    storyPages,
    tracks,
  };
}

export function trackForPage(audio, pageNumber) {
  if (!audio?.available) return null;
  return (audio.tracks || []).find((track) => track.pageNumber === Number(pageNumber)) || null;
}

// Whether the audio element is playing this source (its src is the absolute
// form of the url).
export function isSameAudio(src, url) {
  if (!src || !url) return false;
  try {
    const base = typeof window !== "undefined" ? window.location.href : "https://localhost/";
    return new URL(src, base).href === new URL(url, base).href;
  } catch {
    return src === url;
  }
}

export function formatClock(seconds) {
  const total = Math.max(0, Math.floor(Number(seconds) || 0));
  const m = Math.floor(total / 60);
  const s = String(total % 60).padStart(2, "0");
  return `${m}:${s}`;
}

// The line under the player that says where the audio comes from.
export function readForMeSourceNote(audio) {
  if (!audio?.available) return "";
  const recorded = audio.pagesWithAudio || 0;
  const onDemandVoice = audio.serverVoice ? "read aloud on demand" : "read aloud by this device's voice";
  if (recorded > 0 && audio.pageSynced) return "Every page has recorded Read-for-Me audio.";
  if (recorded > 0) return `${recorded} of ${audio.storyPages || 0} pages recorded; the rest are ${onDemandVoice}.`;
  return audio.serverVoice
    ? "Read aloud on demand in the voice you choose."
    : "Read aloud by this device's voice.";
}
