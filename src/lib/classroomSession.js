// The class a student joined on this device. Only a nickname and the class they
// joined are kept — no account, no email — so reading and check answers can be
// credited to the right student in the teacher's report.
const KEY = "classroom-session";

export function saveClassroomSession(session) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(session || {}));
  } catch {
    /* storage unavailable — the class report simply has nothing to credit */
  }
}

export function getClassroomSession() {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && parsed.studentId ? parsed : null;
  } catch {
    return null;
  }
}

export function clearClassroomSession() {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(KEY);
  } catch {
    /* nothing to clear */
  }
}