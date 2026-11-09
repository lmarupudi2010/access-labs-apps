import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Loader2 } from "lucide-react";
import { useToast } from "@/components/ui/use-toast";

const INTERESTS = ["Adventure", "Animals", "Friendship", "Nature", "Bedtime", "Learning", "Family", "Funny", "Science", "Art", "Kindness", "Imagination"];

export default function PreferencesSection({ profile, onSave }) {
  const [interests, setInterests] = useState(profile?.interests || []);
  const [goalType, setGoalType] = useState(profile?.readingGoalType || "none");
  const [goalValue, setGoalValue] = useState(profile?.readingGoalValue || 0);
  const [notifications, setNotifications] = useState(profile?.notifications !== false);
  const [summaryEmailEnabled, setSummaryEmailEnabled] = useState(profile?.summaryEmailEnabled !== false);
  const [summaryFrequency, setSummaryFrequency] = useState(profile?.summaryFrequency || "weekly");
  const [saving, setSaving] = useState(false);
  const { toast } = useToast();

  const toggleInterest = (i) =>
    setInterests((cur) => (cur.includes(i) ? cur.filter((x) => x !== i) : [...cur, i]));

  const save = async () => {
    setSaving(true);
    try {
      await onSave({
        interests,
        readingGoalType: goalType,
        readingGoalValue: Number(goalValue) || 0,
        notifications,
        summaryEmailEnabled,
        summaryFrequency,
        timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || profile?.timeZone || "",
      });
      toast({ title: "Preferences saved" });
    } catch {
      toast({ title: "Could not save preferences", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <Label className="mb-2 block">Interests</Label>
        <div className="flex flex-wrap gap-2">
          {INTERESTS.map((i) => (
            <button
              key={i}
              type="button"
              onClick={() => toggleInterest(i)}
              className={`px-3 py-1.5 rounded-full text-sm font-medium border transition-colors ${
                interests.includes(i)
                  ? "bg-primary text-primary-foreground border-primary"
                  : "bg-card text-foreground/70 border-border hover:border-primary"
              }`}
            >
              {i}
            </button>
          ))}
        </div>
      </div>
      <div>
        <Label className="mb-2 block">Reading goal</Label>
        <div className="flex gap-3 items-end">
          <div className="flex-1">
            <select value={goalType} onChange={(e) => setGoalType(e.target.value)} className="w-full h-10 rounded-lg border border-input bg-card px-3 text-sm">
              <option value="none">No goal</option>
              <option value="books">Books per week</option>
              <option value="minutes">Minutes per week</option>
            </select>
          </div>
          {goalType !== "none" && (
            <div className="w-28">
              <Input type="number" min="1" value={goalValue} onChange={(e) => setGoalValue(e.target.value)} />
            </div>
          )}
        </div>
      </div>
      <div className="flex items-center justify-between">
        <div>
          <Label htmlFor="notifications">Email notifications</Label>
          <p className="text-xs text-muted-foreground">Reading tips, new releases, and progress nudges.</p>
        </div>
        <Switch id="notifications" checked={notifications} onCheckedChange={setNotifications} />
      </div>
      <div className="border-t border-border pt-5 space-y-4">
        <div className="flex items-center justify-between gap-4">
          <div>
            <Label htmlFor="summaryEmail">Reading summary email</Label>
            <p className="text-xs text-muted-foreground">
              One message for all your children, sent at 6pm your time. Turn it off whenever you like.
            </p>
          </div>
          <Switch
            id="summaryEmail"
            checked={summaryEmailEnabled}
            onCheckedChange={setSummaryEmailEnabled}
          />
        </div>
        {summaryEmailEnabled && (
          <div>
            <Label htmlFor="summaryFrequency" className="mb-2 block">
              How often
            </Label>
            <select
              id="summaryFrequency"
              value={summaryFrequency}
              onChange={(e) => setSummaryFrequency(e.target.value)}
              className="w-full h-10 rounded-lg border border-input bg-card px-3 text-sm"
            >
              <option value="weekly">Every Sunday</option>
              <option value="monthly">First Sunday of the month</option>
            </select>
          </div>
        )}
      </div>
      <Button onClick={save} disabled={saving}>
        {saving && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
        Save preferences
      </Button>
    </div>
  );
}