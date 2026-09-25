import React, { useState, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import { CalendarClock, Info } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import PageShell from "@/components/layout/PageShell";
import PageLoader from "@/components/layout/PageLoader";
import ScheduleSessionForm from "@/components/schedule/ScheduleSessionForm";
import ScheduledSessionList from "@/components/schedule/ScheduledSessionList";

export default function ReadingSchedule() {
  const [searchParams] = useSearchParams();
  const initialBookId = searchParams.get("bookId");
  const { setting, loading: settingLoading } = useSiteSetting();
  const [user, setUser] = useState(null);
  const [books, setBooks] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const [me, publishedBooks, userSessions] = await Promise.all([
          base44.auth.me(),
          base44.entities.Book.filter({ isPublished: true }),
          base44.entities.ReadingSession.filter({}),
        ]);
        setUser(me);
        setBooks(publishedBooks);
        setSessions(userSessions);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const handleCreated = async () => {
    const userSessions = await base44.entities.ReadingSession.filter({});
    setSessions(userSessions);
  };

  const handleDelete = async (id) => {
    try {
      await base44.entities.ReadingSession.delete(id);
      setSessions(sessions.filter((s) => s.id !== id));
    } catch (err) {
      console.error(err);
    }
  };

  if (settingLoading || loading) return <PageLoader />;

  return (
    <PageShell setting={setting}>
      <div className="container-pad mx-auto max-w-pad py-10">
        <div className="flex items-center gap-3 mb-2">
          <span className="w-12 h-12 rounded-2xl bg-primary/10 text-primary flex items-center justify-center">
            <CalendarClock className="w-6 h-6" strokeWidth={1.5} />
          </span>
          <div>
            <h1 className="text-3xl font-extrabold text-foreground">Reading Schedule</h1>
            <p className="text-muted-foreground">Plan read-along sessions and add them to your Google Calendar.</p>
          </div>
        </div>

        <div className="mt-8 grid lg:grid-cols-[420px_1fr] gap-8">
          <div>
            <ScheduleSessionForm
              books={books}
              initialBookId={initialBookId}
              userId={user?.id}
              onCreated={handleCreated}
            />
          </div>
          <div>
            <h2 className="text-lg font-bold text-foreground mb-4">Upcoming Sessions</h2>
            <ScheduledSessionList sessions={sessions} onDelete={handleDelete} />
            <div className="mt-4 flex items-start gap-2 text-sm text-muted-foreground">
              <Info className="w-4 h-4 mt-0.5 shrink-0" />
              <p>Click "Add to Calendar" on any session to open Google Calendar with the event pre-filled — just hit Save and it's on your schedule.</p>
            </div>
          </div>
        </div>
      </div>
    </PageShell>
  );
}