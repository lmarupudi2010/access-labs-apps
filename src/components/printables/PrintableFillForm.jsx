import React from "react";
import FillField from "@/components/printables/FillField";

// Renders a printable's field template: each section lays its answer fields out
// in a two-column grid, with tick-boxes flowing in a wrapped row underneath.
export default function PrintableFillForm({ form, entries, onChange }) {
  return (
    <div className="space-y-8">
      {form.sections.map((section) => {
        const fields = section.fields || [];
        const answers = fields.filter((f) => f.type !== "checkbox");
        const ticks = fields.filter((f) => f.type === "checkbox");
        return (
          <section key={section.title}>
            <h3 className="font-bold text-foreground mb-3">{section.title}</h3>
            {answers.length > 0 && (
              <div className="grid sm:grid-cols-2 gap-4">
                {answers.map((field) => (
                  <FillField
                    key={field.key}
                    field={field}
                    value={entries[field.key]}
                    onChange={onChange}
                  />
                ))}
              </div>
            )}
            {ticks.length > 0 && (
              <div className={`flex flex-wrap gap-x-6 gap-y-1 ${answers.length > 0 ? "mt-2" : ""}`}>
                {ticks.map((field) => (
                  <FillField
                    key={field.key}
                    field={field}
                    value={entries[field.key]}
                    onChange={onChange}
                  />
                ))}
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}