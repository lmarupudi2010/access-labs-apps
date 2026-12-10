import React, { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { base44 } from "@/api/base44Client";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const today = () => new Date().toISOString().slice(0, 10);

// One student's reading check: accuracy, words per minute and comprehension,
// saved against this class only. The server confirms the student belongs to the
// class the teacher opened before it stores anything.
export default function ReadingCheckDialog({ open, onOpenChange, classroomId, student, check, onSaved }) {
  const [form, setForm] = useState({ checkedOn: today(), accuracyPct: "", wordsPerMinute: "", comprehensionPct: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError("");
    setForm({
      checkedOn: check?.checkedOn || today(),
      accuracyPct: check ? String(check.accuracyPct) : "",
      wordsPerMinute: check ? String(check.wordsPerMinute) : "",
      comprehensionPct: check ? String(check.comprehensionPct) : "",
    });
  }, [open, check]);

  const set = (key) => (event) => setForm((prev) => ({ ...prev, [key]: event.target.value }));

  const save = async () => {
    setError("");
    const numbers = {
      accuracyPct: Number(form.accuracyPct),
      wordsPerMinute: Number(form.wordsPerMinute),
      comprehensionPct: Number(form.comprehensionPct),
    };
    if (form.accuracyPct === "" || form.wordsPerMinute === "" || form.comprehensionPct === "") {
      setError("Please fill in accuracy, words per minute and comprehension.");
      return;
    }
    if (numbers.accuracyPct < 0 || numbers.accuracyPct > 100 || numbers.comprehensionPct < 0 || numbers.comprehensionPct > 100) {
      setError("Accuracy and comprehension run from 0 to 100.");
      return;
    }
    if (numbers.wordsPerMinute < 0 || numbers.wordsPerMinute > 400) {
      setError("Words per minute runs from 0 to 400.");
      return;
    }

    setBusy(true);
    try {
      await base44.functions.invoke("classroomTeacher", {
        action: "saveReadingCheck",
        classroomId,
        classroomStudentId: student.id,
        checkedOn: form.checkedOn || today(),
        ...numbers,
      });
      onOpenChange?.(false);
      onSaved?.();
    } catch (err) {
      setError(err?.response?.data?.error || "We could not save that check. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Reading check · {student?.nickname || "Student"}</DialogTitle>
          <DialogDescription>
            Record what you heard. These scores stay with this class and go into the class PDF.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div>
            <Label htmlFor="check-date">Day of the check</Label>
            <Input id="check-date" type="date" value={form.checkedOn} onChange={set("checkedOn")} className="mt-1.5" />
          </div>
          <div>
            <Label htmlFor="check-accuracy">Accuracy (%)</Label>
            <Input
              id="check-accuracy"
              type="number"
              min="0"
              max="100"
              inputMode="numeric"
              value={form.accuracyPct}
              onChange={set("accuracyPct")}
              placeholder="e.g. 94"
              className="mt-1.5"
            />
          </div>
          <div>
            <Label htmlFor="check-wpm">Words per minute</Label>
            <Input
              id="check-wpm"
              type="number"
              min="0"
              max="400"
              inputMode="numeric"
              value={form.wordsPerMinute}
              onChange={set("wordsPerMinute")}
              placeholder="e.g. 62"
              className="mt-1.5"
            />
          </div>
          <div>
            <Label htmlFor="check-comprehension">Comprehension (%)</Label>
            <Input
              id="check-comprehension"
              type="number"
              min="0"
              max="100"
              inputMode="numeric"
              value={form.comprehensionPct}
              onChange={set("comprehensionPct")}
              placeholder="e.g. 80"
              className="mt-1.5"
            />
          </div>
          {error && <p className="text-sm font-semibold text-destructive">{error}</p>}
        </div>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange?.(false)} disabled={busy}>
            Cancel
          </Button>
          <Button type="button" onClick={save} disabled={busy}>
            {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} Save check
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}