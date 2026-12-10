import React, { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { BellOff, Loader2 } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useAuth } from "@/lib/AuthContext";
import { useToast } from "@/components/ui/use-toast";

// The parent's daily reading reminder: a time, the days it should arrive, and
// one obvious switch that stops every reminder. The email itself is sent by the
// readingReminder function; this screen only records what the parent chose.

const DAYS = [
  { value: 1, label: "Mon" },
  { value: 2, label: "Tue" },
  { value: 3, label: "Wed" },
  { value: 4, label: "Thu" },
  { value: 5, label: "Fri" },
  { value: 6, label: "Sat" },
  { value: 0, label: "Sun" },
];

const EVERY_DAY = DAYS.map((d) => d.value);
const WEEKDAYS = [1, 2, 3, 4, 5];

export default function ReminderSection({ profile, onSave }) {
  const { user } = useAuth();
  const { toast } = useToast();
  const [enabled, setEnabled] = useState(profile?.reminderEnabled === true);
  const [time, setTime] = useState(profile?.reminderTime || "19:00");
  const [days, setDays] = useState(
    Array.isArray(profile?.reminderDays) && profile.reminderDays.length
      ? profile.reminderDays.map(Number)
      : EVERY_DAY
  );
  const [children, setChildren] = useState([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!user?.id) return;
    let cancelled = false;
    base44.entities.ReaderProfile.filter({ parentUserId: user.id })
      .then((rows) => {
        if (!cancelled) setChildren((rows || []).map((r) => r.nickname).filter(Boolean));
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [user?.id]);

  const toggleDay = (value) =>
    setDays((cur) => (cur.includes(value) ? cur.filter((d) => d !== value) : [...cur, value]));

  const save = async () => {
    if (enabled && days.length === 0) return;
    setSaving(true);
    try {
      await onSave({
        reminderEnabled: enabled,
        reminderTime: time || "19:00",
        reminderDays: enabled ? [...days].sort((a, b) => a - b) : days,
        timeZone:
          profile?.timeZone || Intl.DateTimeFormat().resolvedOptions().timeZone || "",
      });
      toast({ title: enabled ? "Reading reminder saved" : "Reading reminders are off" });
    } catch {
      toast({ title: "Could not save the reminder", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const childLine = children.length
    ? `The email names ${children.slice(0, 3).join(", ")}${
        children.length > 3 ? ` and ${children.length - 3} more` : ""
      }, with each streak and the next book.`
    : "Add a child profile and the email will name them, with their streak and the next book.";

  return (
    <div className="space-y-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <Label htmlFor="reminderEnabled">Daily reading reminder</Label>
          <p className="text-xs text-muted-foreground">
            One short email on the days you choose, at the time you choose.
          </p>
        </div>
        <Switch id="reminderEnabled" checked={enabled} onCheckedChange={setEnabled} />
      </div>

      {!enabled ? (
        <div className="flex items-start gap-3 rounded-xl border border-border bg-muted/40 p-4">
          <BellOff className="w-5 h-5 text-muted-foreground shrink-0 mt-0.5" />
          <p className="text-sm text-foreground">
            <span className="font-semibold">Reminders are off.</span> You will not get any reminder
            emails. Turn the switch on above to start them again.
          </p>
        </div>
      ) : (
        <>
          <div>
            <Label htmlFor="reminderTime" className="mb-2 block">
              Time
            </Label>
            <input
              id="reminderTime"
              type="time"
              value={time}
              onChange={(e) => setTime(e.target.value)}
              className="h-10 rounded-lg border border-input bg-card px-3 text-sm"
            />
            <p className="text-xs text-muted-foreground mt-2">
              Sent at this time in your own time zone.
            </p>
          </div>

          <div>
            <div className="flex items-center justify-between gap-3 mb-2">
              <Label>Days</Label>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setDays(EVERY_DAY)}
                  className="text-xs font-semibold text-primary hover:underline"
                >
                  Every day
                </button>
                <button
                  type="button"
                  onClick={() => setDays(WEEKDAYS)}
                  className="text-xs font-semibold text-primary hover:underline"
                >
                  Weekdays
                </button>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              {DAYS.map((day) => {
                const on = days.includes(day.value);
                return (
                  <button
                    key={day.value}
                    type="button"
                    aria-pressed={on}
                    onClick={() => toggleDay(day.value)}
                    className={`min-w-[3.25rem] px-3 py-1.5 rounded-full text-sm font-medium border transition-colors ${
                      on
                        ? "bg-primary text-primary-foreground border-primary"
                        : "bg-card text-foreground/70 border-border hover:border-primary"
                    }`}
                  >
                    {day.label}
                  </button>
                );
              })}
            </div>
            {days.length === 0 && (
              <p className="text-xs font-semibold text-destructive mt-2">
                Choose at least one day, or turn the reminder off.
              </p>
            )}
          </div>

          <p className="text-sm text-muted-foreground">{childLine}</p>
        </>
      )}

      <Button onClick={save} disabled={saving || (enabled && days.length === 0)}>
        {saving && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
        Save reminder
      </Button>
    </div>
  );
}