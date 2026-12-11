import React from "react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { MessageCircle, Plus, Trash2 } from "lucide-react";

const TYPES = [
  { value: "recall", label: "Remembering" },
  { value: "inference", label: "Working it out" },
  { value: "feeling", label: "Feelings" },
];

// One question, as an admin edits it: what it asks, how, the choices and which
// one is best, plus the friendly sentence the child reads afterwards, and the
// Let's Talk prompt it was written from.
export default function QuestionFields({ index, draft, onChange, onRemove }) {
  const set = (patch) => onChange({ ...draft, ...patch });
  const options = draft.options || [];

  const setOption = (position, value) => {
    const next = [...options];
    next[position] = value;
    set({ options: next });
  };

  return (
    <div className="rounded-xl border border-border bg-card p-4 space-y-3">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-bold text-foreground">Question {index + 1}</p>
        <div className="flex items-center gap-1">
          <div className="w-40">
            <Select value={draft.question_type} onValueChange={(value) => set({ question_type: value })}>
              <SelectTrigger aria-label={`Question ${index + 1} type`}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {TYPES.map((type) => (
                  <SelectItem key={type.value} value={type.value}>{type.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {onRemove && (
            <Button type="button" variant="ghost" size="icon" aria-label={`Remove question ${index + 1}`} onClick={onRemove}>
              <Trash2 className="w-4 h-4" />
            </Button>
          )}
        </div>
      </div>

      {draft.source_prompt && (
        <p className="flex items-start gap-1.5 rounded-lg bg-muted/60 px-3 py-2 text-xs text-muted-foreground">
          <MessageCircle className="w-3.5 h-3.5 mt-0.5 shrink-0 text-accent" aria-hidden="true" />
          <span>
            <span className="font-semibold text-foreground">From Let's Talk:</span> {draft.source_prompt}
          </span>
        </p>
      )}

      <div>
        <Label htmlFor={`q-${draft.id}`}>Question</Label>
        <Textarea
          id={`q-${draft.id}`}
          value={draft.question_text || ""}
          onChange={(event) => set({ question_text: event.target.value })}
          rows={2}
          className="mt-1"
        />
      </div>

      <div className="space-y-2">
        <Label>Choices</Label>
        {options.map((option, position) => (
          <div key={position} className="flex items-center gap-2">
            <input
              type="radio"
              name={`correct-${draft.id}`}
              checked={Number(draft.correct_option) === position}
              onChange={() => set({ correct_option: position })}
              aria-label={`Choice ${position + 1} is the best answer`}
              className="w-4 h-4 accent-primary shrink-0"
            />
            <Input
              value={option}
              onChange={(event) => setOption(position, event.target.value)}
              placeholder={`Choice ${position + 1}`}
            />
            {options.length > 3 && (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={`Remove choice ${position + 1}`}
                onClick={() => set({ options: options.filter((_, i) => i !== position), correct_option: 0 })}
              >
                <Trash2 className="w-4 h-4" />
              </Button>
            )}
          </div>
        ))}
        {options.length < 4 && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => set({ options: [...options, ""] })}
          >
            <Plus className="w-4 h-4 mr-1" /> Add a fourth choice
          </Button>
        )}
        <p className="text-xs text-muted-foreground">The filled circle marks the best answer.</p>
      </div>

      <div>
        <Label htmlFor={`exp-${draft.id}`}>What to say after any answer</Label>
        <Textarea
          id={`exp-${draft.id}`}
          value={draft.explanation || ""}
          onChange={(event) => set({ explanation: event.target.value })}
          rows={2}
          className="mt-1"
        />
        <p className="mt-1 text-xs text-muted-foreground">
          One friendly sentence. It is shown whether or not the child picked the best answer.
        </p>
      </div>
    </div>
  );
}