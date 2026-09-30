import React from "react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";

// One field of a printable's fill form. Text, date, long-answer and tick-box
// fields all report changes as (key, value) so the page can keep one object.
export default function FillField({ field, value, onChange }) {
  if (field.type === "checkbox") {
    return (
      <label className="flex items-start gap-2.5 py-1.5 cursor-pointer">
        <Checkbox
          checked={value === true}
          onCheckedChange={(checked) => onChange(field.key, checked === true)}
          aria-label={field.label}
          className="mt-0.5"
        />
        <span className="text-sm text-foreground leading-snug">{field.label}</span>
      </label>
    );
  }

  return (
    <label className="block">
      <span className="block text-sm font-semibold text-foreground mb-1.5">{field.label}</span>
      {field.type === "textarea" ? (
        <Textarea
          rows={3}
          value={value || ""}
          onChange={(e) => onChange(field.key, e.target.value)}
          placeholder={field.placeholder || ""}
        />
      ) : (
        <Input
          type={field.type === "date" ? "date" : "text"}
          value={value || ""}
          onChange={(e) => onChange(field.key, e.target.value)}
          placeholder={field.placeholder || ""}
        />
      )}
    </label>
  );
}