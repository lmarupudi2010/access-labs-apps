import React from "react";
import { Trash2 } from "lucide-react";

const inputClass =
  "w-full h-11 rounded-xl border border-border bg-card px-3 text-sm text-foreground " +
  "placeholder:text-muted-foreground/70 focus:outline-none focus:ring-2 focus:ring-primary/30";

// One row of the family's own contact list: who they are, and the number to call.
export default function ContactRow({ contact, index, onChange, onRemove, canRemove }) {
  const set = (changes) => onChange(contact.id, changes);

  return (
    <div className="rounded-2xl border border-border bg-card/70 p-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
          Contact {index + 1}
        </span>
        {canRemove ? (
          <button
            type="button"
            onClick={() => onRemove(contact.id)}
            className="text-muted-foreground hover:text-destructive transition-colors"
            aria-label={`Remove contact ${index + 1}`}
          >
            <Trash2 className="w-4 h-4" />
          </button>
        ) : null}
      </div>

      <div className="mt-2 grid gap-2 sm:grid-cols-2">
        <input
          className={inputClass}
          value={contact.name}
          onChange={(event) => set({ name: event.target.value })}
          placeholder="Name"
          aria-label={`Contact ${index + 1} name`}
        />
        <input
          className={inputClass}
          value={contact.relationship}
          onChange={(event) => set({ relationship: event.target.value })}
          placeholder="Who they are — Mum, doctor, neighbour"
          aria-label={`Contact ${index + 1} relationship`}
        />
        <input
          className={`${inputClass} sm:col-span-2`}
          value={contact.phone}
          onChange={(event) => set({ phone: event.target.value })}
          placeholder="Phone number"
          inputMode="tel"
          aria-label={`Contact ${index + 1} phone number`}
        />
      </div>
    </div>
  );
}