import React from "react";
import { Plus, Trash2, Users } from "lucide-react";
import { Field, SectionTitle } from "./SickDayField";

export default function CaregiverRows({ caregivers, set }) {
  const rows = Array.isArray(caregivers) ? caregivers : [];
  const update = (i, patch) =>
    set({ caregivers: rows.map((r, idx) => (idx === i ? { ...r, ...patch } : r)) });
  const add = () => set({ caregivers: [...rows, { start_time: "", end_time: "", person: "" }] });
  const remove = (i) => set({ caregivers: rows.filter((_, idx) => idx !== i) });

  return (
    <section>
      <SectionTitle icon={Users}>Caregiver schedule</SectionTitle>
      {rows.length === 0 && <p className="sdp-sub">No time blocks added yet.</p>}
      {rows.map((r, i) => (
        <div key={i} className="sdp-row">
          <Field label="From" type="time" value={r.start_time} onChange={(v) => update(i, { start_time: v })} />
          <Field label="To" type="time" value={r.end_time} onChange={(v) => update(i, { end_time: v })} />
          <Field label="Who's watching" value={r.person} onChange={(v) => update(i, { person: v })} placeholder="e.g. Grandma" />
          <button type="button" className="sdp-remove" onClick={() => remove(i)} aria-label="Remove time block">
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      ))}
      <button type="button" className="sdp-add" onClick={add}>
        <Plus /> Add time block
      </button>
    </section>
  );
}