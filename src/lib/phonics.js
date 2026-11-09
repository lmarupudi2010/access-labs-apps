import { base44 } from "@/api/base44Client";

// The Learn to Read strand: twelve phonics units, four lessons each, and each
// child's own progress through them. Stories are untouched — this is its own
// path, with its own vocabulary and its own rules.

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

export async function loadProgress(profileId) {
  if (!profileId) return [];
  try {
    return await base44.entities.PhonicsProgress.filter({ profileId });
  } catch {
    return [];
  }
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

export function unitDone(map, unitOrder) {
  const set = map[unitOrder];
  return !!set && set.size >= LESSON_TYPES.length;
}

// Unit one is open; every later unit opens once the unit before it is finished.
export function isUnlocked(units, map, unitOrder) {
  const sorted = [...units].sort((a, b) => a.order - b.order);
  const index = sorted.findIndex((u) => u.order === unitOrder);
  if (index <= 0) return true;
  return unitDone(map, sorted[index - 1].order);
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
  if (!userId || !profileId) return { saved: false };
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