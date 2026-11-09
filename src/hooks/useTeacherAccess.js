import { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { useAuth } from "@/lib/AuthContext";

// Whether the signed-in account can use the teacher tools: a verified teacher
// (teacherVerifiedAt, written only by a school code) or an admin. Everything
// teacher-only in the catalogue and on a book page keys off this.
export default function useTeacherAccess() {
  const { user, isAuthenticated } = useAuth();
  const [profile, setProfile] = useState(null);
  const [classrooms, setClassrooms] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!user?.id) {
        if (!cancelled) setLoading(false);
        return;
      }
      const rows = await base44.entities.UserProfile.filter(
        { userId: user.id },
        "-created_date",
        1
      ).catch(() => []);
      if (cancelled) return;
      const mine = (rows || [])[0] || null;
      setProfile(mine);
      const isTeacher = user.role === "admin" || Boolean(mine?.teacherVerifiedAt);
      if (isTeacher) {
        const res = await base44.functions
          .invoke("classroomTeacher", { action: "list" })
          .catch(() => null);
        if (!cancelled) setClassrooms(res?.data?.classrooms || []);
      }
      if (!cancelled) setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [user?.id]);

  const isTeacher = Boolean(user?.id) && (user.role === "admin" || Boolean(profile?.teacherVerifiedAt));
  return { user, isAuthenticated, profile, isTeacher, classrooms, loading };
}