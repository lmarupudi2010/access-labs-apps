import test from "node:test";
import assert from "node:assert/strict";
import {
  buildReadForMeAudio,
  isNarratableBook,
  limitReadForMeAudio,
  readForMeAudioForReader,
  trackForPage,
} from "./readForMeAudio.js";
import {
  readForMeAudioOf,
  readForMeSourceNote,
  trackForPage as clientTrackForPage,
  isSameAudio,
  formatClock,
} from "../../src/lib/readForMeAudio.js";

function page(pageNumber, narrationUrl, extra = {}) {
  return { id: `p${pageNumber}`, pageNumber, pageText: `<p>Page ${pageNumber}</p>`, narrationUrl, ...extra };
}

const R2 = "https://media.example.com/narration";
const STORY = { id: "b1", bookType: "Storybook", category: "Picture Book", readAlongEnabled: true };

test("a book's recorded page narration becomes one Read-for-Me track per page, in page order", () => {
  const audio = buildReadForMeAudio(
    [
      page(3, `${R2}/3.mp3`),
      page(1, `${R2}/1.mp3`, { durationMs: 4200 }),
      page(2, `${R2}/2.mp3`),
      { pageNumber: 0, readerHtml: "<div>chunk</div>", narrationUrl: `${R2}/chunk.mp3` },
    ],
    STORY
  );
  assert.equal(audio.available, true);
  assert.equal(audio.pageSynced, true);
  assert.deepEqual(audio.tracks.map((t) => t.pageNumber), [1, 2, 3]);
  assert.equal(audio.tracks[0].durationMs, 4200);
  assert.equal(audio.tracks[1].durationMs, null);
});

test("a story with no recordings is still read aloud on demand, so the player is offered", () => {
  const audio = buildReadForMeAudio([page(1, ""), page(2, null)], STORY);
  assert.equal(audio.available, true);
  assert.equal(audio.onDemand, true);
  assert.equal(audio.serverVoice, true);
  assert.equal(audio.tracks.length, 0);
  assert.equal(audio.pageSynced, false);
});

test("a book with nothing to read aloud shows no player", () => {
  assert.equal(buildReadForMeAudio([], STORY).available, false);
  assert.equal(buildReadForMeAudio(null, STORY).available, false);
  assert.equal(buildReadForMeAudio([page(1, null, { pageText: "<p> </p>" })], STORY).available, false);
  const coloring = buildReadForMeAudio([page(1, `${R2}/1.mp3`)], { bookType: "Coloring Book" });
  assert.equal(coloring.available, false);
  assert.equal(coloring.tracks.length, 0);
  assert.equal(buildReadForMeAudio([page(1, null)], { ...STORY, readAlongEnabled: false }).available, false);
  assert.equal(isNarratableBook({ bookType: "Activity/Workbook" }), false);
  assert.equal(isNarratableBook({ category: "Coloring Book" }), false);
  assert.equal(isNarratableBook(null), false);
  assert.equal(isNarratableBook(STORY), true);
});

test("only https recordings count; unsafe or malformed addresses fall back to on-demand", () => {
  const audio = buildReadForMeAudio(
    [
      page(1, "javascript:alert(1)"),
      page(2, "http://media.example.com/2.mp3"),
      page(3, "//evil.example/3.mp3"),
      page(4, `${R2}/4.mp3`),
    ],
    STORY
  );
  assert.deepEqual(audio.tracks.map((t) => t.pageNumber), [4]);
  assert.equal(audio.pageSynced, false);
  assert.equal(audio.pagesWithAudio, 1);
  assert.equal(audio.storyPages, 4);
  assert.equal(audio.onDemand, true);
});

test("an entitled reader gets every track and server narration", () => {
  const audio = buildReadForMeAudio([page(1, `${R2}/1.mp3`), page(2, null)], STORY);
  const mine = readForMeAudioForReader(audio, { entitled: true });
  assert.equal(mine, audio);
  assert.equal(mine.serverVoice, true);
});

test("an approved sample gets the tracks of its own pages only, and no server narration", () => {
  const all = [1, 2, 3, 4].map((n) => page(n, `${R2}/${n}.mp3`));
  const audio = buildReadForMeAudio(all, STORY);
  const sample = readForMeAudioForReader(audio, { samplePages: all.slice(0, 2) });
  assert.deepEqual(sample.tracks.map((t) => t.pageNumber), [1, 2]);
  assert.equal(sample.pageSynced, true);
  assert.equal(sample.tracks.some((t) => t.url.endsWith("/3.mp3") || t.url.endsWith("/4.mp3")), false);
  assert.equal(sample.serverVoice, false);
  assert.equal(limitReadForMeAudio(audio, []).available, false);
});

test("a reader with neither an entitlement nor an approved sample gets no audio", () => {
  const audio = buildReadForMeAudio([page(1, `${R2}/1.mp3`)], STORY);
  const none = readForMeAudioForReader(audio, {});
  assert.equal(none.available, false);
  assert.equal(none.onDemand, false);
  assert.equal(none.tracks.length, 0);
  assert.equal(readForMeAudioForReader(audio).available, false);
});

test("the player finds the recorded track for the page on screen, and none for an on-demand page", () => {
  const audio = buildReadForMeAudio([page(1, `${R2}/1.mp3`), page(2, "")], STORY);
  assert.equal(trackForPage(audio, 1).url, `${R2}/1.mp3`);
  assert.equal(trackForPage(audio, 2), null);
  assert.equal(trackForPage({ available: false, tracks: [] }, 1), null);
});

test("the reader uses the server's manifest, and rebuilds it from pages for an older offline copy", () => {
  const pages = [page(1, `${R2}/1.mp3`), page(2, `${R2}/2.mp3`)];
  const sent = { readForMeAudio: buildReadForMeAudio(pages.slice(0, 1), STORY), pages };
  assert.deepEqual(readForMeAudioOf(sent).tracks.map((t) => t.pageNumber), [1]);

  const offline = { pages: [page(2, `${R2}/2.mp3`), page(1, `${R2}/1.mp3`), page(-1, `${R2}/x.mp3`)] };
  const rebuilt = readForMeAudioOf(offline);
  assert.equal(rebuilt.available, true);
  assert.equal(rebuilt.pageSynced, true);
  assert.deepEqual(rebuilt.tracks.map((t) => t.pageNumber), [1, 2]);
  assert.equal(clientTrackForPage(rebuilt, 2).url, `${R2}/2.mp3`);
  assert.equal(readForMeAudioOf({ ...offline, halfPreview: true }).serverVoice, false);

  const unsafe = readForMeAudioOf({ readForMeAudio: { tracks: [{ pageNumber: 1, url: "javascript:x" }] } });
  assert.equal(unsafe.available, false);
  assert.equal(readForMeAudioOf(null).available, false);
});

test("the player says where the audio comes from", () => {
  const all = buildReadForMeAudio([page(1, `${R2}/1.mp3`), page(2, `${R2}/2.mp3`)], STORY);
  assert.equal(readForMeSourceNote(all), "Every page has recorded Read-for-Me audio.");
  const mixed = buildReadForMeAudio([page(1, `${R2}/1.mp3`), page(2, null)], STORY);
  assert.equal(readForMeSourceNote(mixed), "1 of 2 pages recorded; the rest are read aloud on demand.");
  const sample = readForMeAudioForReader(mixed, { samplePages: [page(1), page(2)] });
  assert.equal(readForMeSourceNote(sample), "1 of 2 pages recorded; the rest are read aloud by this device's voice.");
  assert.equal(readForMeSourceNote(buildReadForMeAudio([page(1, null)], STORY)), "Read aloud on demand in the voice you choose.");
  assert.equal(readForMeSourceNote({ available: false }), "");
});

test("the player knows when the audio element is on its track and shows a clock", () => {
  assert.equal(isSameAudio(`${R2}/1.mp3`, `${R2}/1.mp3`), true);
  assert.equal(isSameAudio(`${R2}/2.mp3`, `${R2}/1.mp3`), false);
  assert.equal(isSameAudio("", `${R2}/1.mp3`), false);
  assert.equal(formatClock(0), "0:00");
  assert.equal(formatClock(75.4), "1:15");
});
