import React, { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { BadgeCheck, Loader2 } from "lucide-react";
import SchoolCodeManager from "@/components/admin/SchoolCodeManager";

// Admin view of teacher verification requests. Marking a teacher verified is
// the only way the 30-day trial clock starts (teacherVerifiedAt).
const STATES = [
  { value: "verified", label: "Verified" },
  { value: "pending", label: "Pending" },
  { value: "unverified", label: "Unverified" },
];

export default function AdminTeachers() {
  const [teachers, setTeachers] = useState([]);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState("");
  const [loading, setLoading] = useState(true);

  const load = async () => {
    const res = await base44.functions.invoke("adminTeacherVerification", { action: "list" });
    setTeachers(res.data.teachers || []);
  };

  useEffect(() => {
    load()
      .catch((err) => setError(err?.response?.data?.error || "Could not load teacher requests."))
      .finally(() => setLoading(false));
  }, []);

  const setState = async (profileId, state) => {
    setError("");
    setBusyId(profileId);
    try {
      await base44.functions.invoke("adminTeacherVerification", { action: "set", profileId, state });
      await load();
    } catch (err) {
      setError(err?.response?.data?.error || "Could not update that teacher.");
    } finally {
      setBusyId("");
    }
  };

  return (
    <div className="p-6 sm:p-8">
      <h1 className="font-heading text-2xl font-extrabold text-foreground">Teachers</h1>
      <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
        Teachers verify themselves by redeeming the code of their school. Verifying starts their
        30-day trial and unlocks assigning books. Unverified teachers keep a class and its
        records; the trial clock is not running.
      </p>

      <SchoolCodeManager />

      {error && <p className="mt-4 text-sm font-semibold text-destructive">{error}</p>}

      {loading ? (
        <div className="mt-6 flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="w-4 h-4 animate-spin" /> Loading…
        </div>
      ) : teachers.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-dashed border-border bg-card p-8 text-center text-sm text-muted-foreground">
          No teacher has asked to be verified yet.
        </div>
      ) : (
        <div className="mt-6 overflow-x-auto rounded-2xl border border-border bg-card">
          <table className="w-full min-w-[640px] text-sm">
            <thead className="bg-muted/50 text-left text-xs uppercase tracking-wide text-muted-foreground">
              <tr>
                <th className="px-4 py-3">Teacher</th>
                <th className="px-4 py-3">State</th>
                <th className="px-4 py-3">Verified</th>
                <th className="px-4 py-3">Set</th>
              </tr>
            </thead>
            <tbody>
              {teachers.map((teacher) => (
                <tr key={teacher.profileId} className="border-t border-border">
                  <td className="px-4 py-3">
                    <span className="block font-semibold text-foreground">{teacher.displayName || teacher.email || teacher.userId}</span>
                    <span className="block text-xs text-muted-foreground">{teacher.email}</span>
                  </td>
                  <td className="px-4 py-3">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-secondary px-2.5 py-1 text-xs font-bold text-secondary-foreground">
                      {teacher.state === "verified" && <BadgeCheck className="w-3.5 h-3.5" />}
                      {teacher.state}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-xs text-muted-foreground">
                    {teacher.verifiedAt ? new Date(teacher.verifiedAt).toLocaleDateString() : "—"}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-1.5">
                      {STATES.filter((s) => s.value !== teacher.state).map((s) => (
                        <button
                          key={s.value}
                          type="button"
                          disabled={busyId === teacher.profileId}
                          onClick={() => setState(teacher.profileId, s.value)}
                          className="rounded-lg border border-border px-2.5 py-1.5 text-xs font-bold text-foreground/80 hover:bg-muted disabled:opacity-50"
                        >
                          {s.label}
                        </button>
                      ))}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}