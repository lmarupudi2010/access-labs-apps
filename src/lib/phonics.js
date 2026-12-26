import { base44 } from "@/api/base44Client";

// The Learn to Read strand: twelve phonics units, four lessons each, and each
// child's own progress through them. Stories are untouched — this is its own
// path, with its own vocabulary and its own rules.

// The one lesson anyone can open before a code: unit 1, Hear it.
export function isFreePhonicsLesson(unitOrder, lessonType) {
  return Number(unitOrder) === 1 && lessonType === "hear";
}

export const LESSON_TYPES = [
  { type: "hear", label: "Hear it", blurb: "The sound, and the shape your mouth makes" },
  { type: "find", label: "Find it", blurb: "Tap the picture that starts with the sound" },
  { type: "blend", label: "Blend it", blurb: "Build a word, then hear it" },
  { type: "read", label: "Read it", blurb: "A little book made of sounds you know" },
];

export async function loadPhonicsData() {
  const [units, lessons] = await Promise.all([
    base44.entities.PhonicsUnit.list(),
    base44.entities.PhonicsLesson.list(),
  ]);
  return {
    units: (units || []).filter((u) => u.isPublished !== false).sort((a, b) => a.order - b.order),
    lessons: (lessons || []).sort((a, b) => a.unit_order - b.unit_order || a.order - b.order),
  };
}

// Progress for a visitor with no account or no child profile chosen: kept in
// this browser only, so the path still unlocks and a child can carry on. A
// parent who picks a profile gets the same progress on every device instead.
const LOCAL_KEY = "phonics_progress";

function readLocal() {
  try {
    const raw = localStorage.getItem(LOCAL_KEY);
    const rows = raw ? JSON.parse(raw) : [];
    return Array.isArray(rows) ? rows : [];
  } catch {
    return [];
  }
}

function writeLocal(rows) {
  try {
    localStorage.setItem(LOCAL_KEY, JSON.stringify(rows));
  } catch {
    /* storage blocked — the path still plays, it just cannot remember */
  }
}

export async function loadProgress(profileId) {
  if (!profileId) return readLocal();
  try {
    return await base44.entities.PhonicsProgress.filter({ profileId });
  } catch {
    return readLocal();
  }
}

// A lesson can only be played once it actually has something to show. An empty
// one is still being written, so the child is told plainly instead of landing on
// a blank screen.
export function lessonReady(record) {
  if (!record) return false;
  const content = record.content || {};
  if (record.type === "hear") {
    return (content.sounds || []).length > 0 || (content.words || []).length > 0;
  }
  if (record.type === "find") return (content.rounds || []).length > 0;
  if (record.type === "blend") return (content.words || []).length > 0;
  if (record.type === "read") {
    return record.status === "approved" && (content.pages || []).length > 0;
  }
  return true;
}

// The lessons of a unit a child can actually play. A lesson that is still being
// written never holds the unit — or the rest of the path — shut.
export function playableTypes(lessons, unitOrder) {
  return lessonsForUnit(lessons, unitOrder)
    .filter(lessonReady)
    .map((lesson) => lesson.type);
}

export function lessonsForUnit(lessons, unitOrder) {
  return (lessons || []).filter((l) => l.unit_order === unitOrder).sort((a, b) => a.order - b.order);
}

// Which of a unit's four lessons the child has finished.
export function progressMap(rows) {
  const map = {};
  (rows || []).forEach((row) => {
    if (!row) return;
    if (!map[row.unitOrder]) map[row.unitOrder] = new Set();
    map[row.unitOrder].add(row.lessonType);
  });
  return map;
}

export function unitDone(map, unitOrder, playable) {
  const set = map[unitOrder];
  if (!set) return false;
  const need = playable && playable.length ? playable : LESSON_TYPES.map((lesson) => lesson.type);
  return need.every((type) => set.has(type));
}

// Unit one is open; every later unit opens once the unit before it is finished.
// `lessons` is passed in so a lesson still being written cannot leave the path
// permanently locked.
export function isUnlocked(units, map, unitOrder, lessons) {
  const sorted = [...units].sort((a, b) => a.order - b.order);
  const index = sorted.findIndex((u) => u.order === unitOrder);
  if (index <= 0) return true;
  const previous = sorted[index - 1].order;
  return unitDone(map, previous, lessons ? playableTypes(lessons, previous) : null);
}

// A sound counts as mastered once the whole unit that teaches it is finished.
export function masteredSounds(units, map) {
  const sounds = [];
  [...units]
    .sort((a, b) => a.order - b.order)
    .forEach((unit) => {
      if (!unitDone(map, unit.order)) return;
      (unit.focus_sounds || []).forEach((sound) => sounds.push(sound));
    });
  return [...new Set(sounds)];
}

export async function completeLesson({ userId, profileId, unitOrder, lessonType, sounds }) {
  // No account or no profile chosen: remember it in this browser, so the unit
  // still shows as finished and the next one opens.
  if (!userId || !profileId) {
    const rows = readLocal();
    if (!rows.some((row) => row.unitOrder === unitOrder && row.lessonType === lessonType)) {
      rows.push({ unitOrder, lessonType });
      writeLocal(rows);
    }
    return { saved: true, local: true };
  }
  try {
    const existing = await base44.entities.PhonicsProgress.filter({ profileId, unitOrder, lessonType });
    if (existing && existing[0]) return { saved: true, already: true };
    await base44.entities.PhonicsProgress.create({
      userId,
      profileId,
      unitOrder,
      lessonType,
      sounds: sounds || [],
      completedAt: new Date().toISOString(),
    });
    return { saved: true };
  } catch {
    return { saved: false };
  }
}