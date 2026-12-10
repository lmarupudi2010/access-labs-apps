import React, { useCallback, useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { AlertCircle, Loader2, RefreshCw, School, Users } from "lucide-react";

// Bring a Google Classroom roster into this class, beside the join code. The
// site holds one Classroom connection; while it is missing the card says so
// instead of offering a button that cannot work. Children are only staged here:
// the teacher confirms them in the roster before they join the class.
export default function GoogleClassroomImportCard({ classroomId, onImported }) {
  const [checking, setChecking] = useState(true);
  const [available, setAvailable] = useState(false);
  const [reason, setReason] = useState("");
  const [courses, setCourses] = useState([]);
  const [courseId, setCourseId] = useState("");
  const [roster, setRoster] = useState(null);
  const [chosen, setChosen] = useState({});
  const [loadingRoster, setLoadingRoster] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const check = useCallback(async () => {
    setChecking(true);
    setError("");
    try {
      const res = await base44.functions.invoke("classroomGoogleImport", { action: "status" });
      const data = res.data || {};
      setAvailable(Boolean(data.available));
      setReason(data.reason || "");
      setCourses(Array.isArray(data.courses) ? data.courses : []);
    } catch (err) {
      setAvailable(false);
      setReason("");
      setError(err?.response?.data?.error || "We could not reach Google Classroom just now.");
    } finally {
      setChecking(false);
    }
  }, []);

  useEffect(() => {
    check();
  }, [check]);

  const loadRoster = async (nextCourseId) => {
    setCourseId(nextCourseId);
    setRoster(null);
    setChosen({});
    setMessage("");
    setError("");
    if (!nextCourseId) return;
    setLoadingRoster(true);
    try {
      const res = await base44.functions.invoke("classroomGoogleImport", {
        action: "roster",
        classroomId,
        courseId: nextCourseId,
      });
      const data = res.data || {};
      if (!data.available) {
        setAvailable(false);
        setReason(data.reason || "");
        return;
      }
      const students = Array.isArray(data.students) ? data.students : [];
      setRoster(students);
      const picked = {};
      students.forEach((row) => {
        if (!row.alreadyInClass) picked[row.googleUserId] = true;
      });
      setChosen(picked);
    } catch (err) {
      setError(err?.response?.data?.error || "That roster could not be read. Please try again.");
    } finally {
      setLoadingRoster(false);
    }
  };

  const toggle = (id) => setChosen((prev) => ({ ...prev, [id]: !prev[id] }));

  const importChosen = async () => {
    const ids = Object.keys(chosen).filter((id) => chosen[id]);
    if (ids.length === 0) {
      setError("Choose at least one child to bring in.");
      return;
    }
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const res = await base44.functions.invoke("classroomGoogleImport", {
        action: "import",
        classroomId,
        courseId,
        googleUserIds: ids,
      });
      const added = Number(res.data?.added || 0);
      const skipped = Number(res.data?.skipped || 0);
      setMessage(
        added > 0
          ? `${added} ${added === 1 ? "child is" : "children are"} waiting below for your confirmation.`
          : "Those children are already in this class."
      );
      if (skipped > 0 && added > 0) {
        setMessage((prev) => `${prev} ${skipped} were already in the class.`);
      }
      setRoster(null);
      setChosen({});
      setCourseId("");
      if (added > 0) onImported?.();
    } catch (err) {
      setError(err?.response?.data?.error || "We could not bring that roster in. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const selectedCount = Object.keys(chosen).filter((id) => chosen[id]).length;

  return (
    <section className="rounded-2xl border border-border bg-card p-5">
      <h2 className="flex items-center gap-2 font-heading text-lg font-bold text-foreground">
        <School className="h-4 w-4 text-primary" /> Import from Google Classroom
      </h2>

      {checking ? (
        <p className="mt-3 flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" /> Checking the Google Classroom connection…
        </p>
      ) : !available ? (
        <div className="mt-3 rounded-xl border border-dashed border-border bg-muted/40 p-4">
          <p className="flex items-center gap-2 text-sm font-bold text-foreground">
            <AlertCircle className="h-4 w-4 text-muted-foreground" /> Google Classroom is not connected
          </p>
          <p className="mt-1.5 text-sm text-muted-foreground">
            {reason === "unavailable"
              ? "Google Classroom did not answer just now. Nothing can be imported until it does."
              : "Class rosters can be imported once the site's Google Classroom account is connected. Until then, students join with the class code above."}
          </p>
          <button
            type="button"
            onClick={check}
            className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-border bg-background px-3 py-1.5 text-xs font-bold text-foreground hover:bg-muted"
          >
            <RefreshCw className="h-3.5 w-3.5" /> Check again
          </button>
        </div>
      ) : courses.length === 0 ? (
        <p className="mt-3 rounded-xl border border-dashed border-border p-4 text-sm text-muted-foreground">
          No active Google Classroom classes were found on the connected account.
        </p>
      ) : (
        <div className="mt-3 space-y-3">
          <p className="text-xs text-muted-foreground">
            A confirmed child is on this roster. To read, they still open{" "}
            <span className="font-bold text-foreground">Join a class</span> on their device with the class
            code above.
          </p>
          <label className="block">
            <span className="text-sm font-bold text-foreground">Your Google Classroom class</span>
            <select
              value={courseId}
              onChange={(e) => loadRoster(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
            >
              <option value="">Choose a class…</option>
              {courses.map((course) => (
                <option key={course.id} value={course.id}>
                  {course.name}
                  {course.section ? ` · ${course.section}` : ""}
                </option>
              ))}
            </select>
          </label>

          {loadingRoster && (
            <p className="flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" /> Reading that roster…
            </p>
          )}

          {roster && roster.length === 0 && (
            <p className="rounded-xl border border-dashed border-border p-4 text-sm text-muted-foreground">
              That Google Classroom class has no students listed.
            </p>
          )}

          {roster && roster.length > 0 && (
            <div>
              <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
                Choose the children to bring in
              </p>
              <ul className="mt-2 divide-y divide-border rounded-xl border border-border">
                {roster.map((row) => (
                  <li key={row.googleUserId} className="flex items-center justify-between gap-3 px-3 py-2">
                    <label className="flex items-center gap-2 text-sm font-semibold text-foreground">
                      <input
                        type="checkbox"
                        checked={Boolean(chosen[row.googleUserId]) && !row.alreadyInClass}
                        disabled={row.alreadyInClass}
                        onChange={() => toggle(row.googleUserId)}
                        className="h-4 w-4 accent-current"
                      />
                      {row.nickname}
                    </label>
                    {row.alreadyInClass && (
                      <span className="text-[11px] font-bold text-muted-foreground">Already in class</span>
                    )}
                  </li>
                ))}
              </ul>
              <p className="mt-2 text-xs text-muted-foreground">
                Only a first name is kept — never an email address or a full name.
              </p>
              <button
                type="button"
                onClick={importChosen}
                disabled={busy || selectedCount === 0}
                className="mt-3 inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-bold text-primary-foreground disabled:opacity-60"
              >
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Users className="h-4 w-4" />}
                Bring in {selectedCount || 0} {selectedCount === 1 ? "child" : "children"}
              </button>
            </div>
          )}

          {message && (
            <p className="rounded-xl border border-primary/25 bg-secondary/60 p-3 text-sm font-semibold text-foreground">
              {message}
            </p>
          )}
        </div>
      )}

      {error && <p className="mt-3 text-sm font-semibold text-destructive">{error}</p>}
    </section>
  );
}