import React, { useCallback, useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { useAuth } from "@/lib/AuthContext";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import PageShell from "@/components/layout/PageShell";
import PageLoader from "@/components/layout/PageLoader";
import TeacherStatusCard from "@/components/teachers/TeacherStatusCard";
import CreateClassCard from "@/components/teachers/CreateClassCard";
import ClassListCard from "@/components/teachers/ClassListCard";
import ClassCodeSearch from "@/components/teachers/ClassCodeSearch";
import RosterCard from "@/components/teachers/RosterCard";
import GoogleClassroomImportCard from "@/components/teachers/GoogleClassroomImportCard";
import TeacherLockedPanel from "@/components/teachers/TeacherLockedPanel";
import AssignBookCard from "@/components/teachers/AssignBookCard";
import ProgressGrid from "@/components/teachers/ProgressGrid";
import ClassReportCard from "@/components/teachers/ClassReportCard";
import ClassStandardsCard from "@/components/teachers/ClassStandardsCard";

// The teacher's own workspace: verification state, classes, the roster, the
// books assigned and the progress that comes from real reading records.
export default function TeacherDashboard() {
  const { user } = useAuth();
  const { setting } = useSiteSetting();
  const [profile, setProfile] = useState(null);
  const [plan, setPlan] = useState(null);
  const [classrooms, setClassrooms] = useState([]);
  const [activeId, setActiveId] = useState("");
  const [progress, setProgress] = useState(null);
  const [report, setReport] = useState(null);
  const [reportLoading, setReportLoading] = useState(false);
  const [error, setError] = useState("");

  const loadProfile = useCallback(async () => {
    if (!user?.id) return;
    const rows = await base44.entities.UserProfile.filter({ userId: user.id }, "-created_date", 1).catch(() => []);
    setProfile((rows && rows[0]) || { userId: user.id });
  }, [user?.id]);

  const loadPlan = useCallback(async () => {
    const rows = await base44.entities.Plans.list("sort_order", 50).catch(() => []);
    setPlan((rows || []).find((row) => row.name === "Teacher") || null);
  }, []);

  const loadClasses = useCallback(async () => {
    try {
      const res = await base44.functions.invoke("classroomTeacher", { action: "list" });
      setClassrooms(res.data.classrooms || []);
    } catch (err) {
      setError(err?.response?.data?.error || "We could not load your classes.");
    }
  }, []);

  const loadProgress = useCallback(async (classroomId) => {
    if (!classroomId) {
      setProgress(null);
      return;
    }
    try {
      const res = await base44.functions.invoke("classroomTeacher", { action: "progress", classroomId });
      setProgress(res.data);
    } catch (err) {
      setProgress(null);
      setError(err?.response?.data?.error || "We could not load this class.");
    }
  }, []);

  // The class report (per student, per assignment and by standard) is built
  // server-side from this class's own records only.
  const loadReport = useCallback(async (classroomId) => {
    if (!classroomId) {
      setReport(null);
      return;
    }
    setReportLoading(true);
    try {
      const res = await base44.functions.invoke("classroomTeacher", {
        action: "report",
        classroomId,
      });
      setReport(res.data);
    } catch {
      setReport(null);
    } finally {
      setReportLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!user?.id) return;
    loadProfile();
    loadPlan();
    loadClasses();
  }, [user?.id, loadProfile, loadPlan, loadClasses]);

  // Keep a valid class selected at all times.
  useEffect(() => {
    if (classrooms.length === 0) {
      setActiveId("");
      return;
    }
    setActiveId((prev) => (classrooms.some((c) => c.id === prev) ? prev : classrooms[0].id));
  }, [classrooms]);

  useEffect(() => {
    loadProgress(activeId);
    loadReport(activeId);
  }, [activeId, loadProgress, loadReport]);

  const handleCreated = async (classroom) => {
    setError("");
    setActiveId(classroom.id);
    await loadClasses();
  };

  // A code lookup opens that class and brings its materials into view.
  const handleFoundClass = (classroomId) => {
    setError("");
    setActiveId(classroomId);
    requestAnimationFrame(() => {
      document.getElementById("class-materials")?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  };

  const handleArchive = async (classroomId) => {
    setError("");
    try {
      await base44.functions.invoke("classroomTeacher", { action: "archive", classroomId });
      await loadClasses();
    } catch (err) {
      setError(err?.response?.data?.error || "We could not archive that class.");
    }
  };

  if (!user) return <PageLoader />;

  const activeClassroom = progress?.classroom || classrooms.find((c) => c.id === activeId) || null;
  const price = plan?.yearly_usd ? `$${plan.yearly_usd} a year` : null;
  // teacherVerifiedAt is the trusted signal (written only by the school-code
  // redemption): while it is empty a teacher can set up a class and roster but
  // cannot assign books or open Classroom Mode.
  const canAssign = Boolean(profile?.teacherVerifiedAt);
  const profileLoading = profile === null;

  return (
    <PageShell
      setting={setting}
      seo={{
        title: "Teacher dashboard | Access Labs",
        description: "Create a class, share the code, assign books and see how the class is reading.",
        path: "/teacher",
      }}
    >
      <div className="container-pad mx-auto max-w-pad py-10">
        <header className="mb-6">
          <h1 className="font-heading text-3xl font-extrabold text-foreground">Teacher dashboard</h1>
          <p className="mt-2 max-w-2xl text-muted-foreground">
            Teacher plan{price ? ` · ${price}` : ""} · one teacher · up to 35 students per class.
            Students join with a class code and a nickname — no student email or full name.
          </p>
        </header>

        {/* The class-code lookup is the fastest way back into a class, so it sits
            above the workspace rather than buried in the side column. */}
        <div className="mb-5">
          <ClassCodeSearch classrooms={classrooms} onFound={handleFoundClass} />
        </div>

        <div className="grid gap-5 lg:grid-cols-[340px_1fr] lg:items-start">
          <div className="space-y-5">
            <TeacherStatusCard profile={profile || { userId: user.id }} onVerified={loadProfile} />
            <CreateClassCard onCreated={handleCreated} />
            <ClassListCard
              classrooms={classrooms}
              activeId={activeId}
              onSelect={setActiveId}
              onArchive={handleArchive}
            />
          </div>

          <div id="class-materials" className="space-y-5 scroll-mt-24">
            {error && (
              <p className="rounded-xl border border-destructive/30 bg-destructive/5 p-3 text-sm font-semibold text-destructive">
                {error}
              </p>
            )}

            {activeId && activeClassroom ? (
              <>
                <RosterCard
                  classroom={activeClassroom}
                  students={progress?.students || []}
                  pending={progress?.pending || []}
                  onChanged={() => loadProgress(activeId)}
                />
                {profileLoading ? null : canAssign ? (
                  <>
                    {/* Importing a Google Classroom roster sits beside the join
                        code, and only opens for a verified teacher. */}
                    <GoogleClassroomImportCard
                      classroomId={activeId}
                      onImported={() => loadProgress(activeId)}
                    />
                    <AssignBookCard
                      classroomId={activeId}
                      assignments={progress?.assignments || []}
                      onChanged={() => loadProgress(activeId)}
                    />
                    <ProgressGrid
                      students={progress?.students || []}
                      assignments={progress?.assignments || []}
                      statuses={progress?.statuses || {}}
                    />
                    <ClassReportCard
                      report={report}
                      className={activeClassroom?.className}
                      loading={reportLoading}
                    />
                    <ClassStandardsCard report={report} />
                  </>
                ) : (
                  <TeacherLockedPanel />
                )}
              </>
            ) : (
              <div className="rounded-2xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground">
                Create your first class to get a code for your students.
              </div>
            )}
          </div>
        </div>
      </div>
    </PageShell>
  );
}