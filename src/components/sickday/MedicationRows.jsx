import React from "react";
import { Plus, Trash2, Pill } from "lucide-react";
import { Field, SectionTitle } from "./SickDayField";

export default function MedicationRows({ medications, set }) {
  const rows = Array.isArray(medications) ? medications : [];
  const update = (i, patch) =>
    set({ medications: rows.map((r, idx) => (idx === i ? { ...r, ...patch } : r)) });
  const add = () => set({ medications: [...rows, { name: "", dose: "", time: "", notes: "" }] });
  const remove = (i) => set({ medications: rows.filter((_, idx) => idx !== i) });

  return (
    <section>
      <SectionTitle icon={Pill}>Medications &amp; times</SectionTitle>
      {rows.length === 0 && <p className="sdp-sub">No medications added yet.</p>}
      {rows.map((r, i) => (
        <div key={i} className="sdp-row">
          <Field label="Medicine" value={r.name} onChange={(v) => update(i, { name: v })} placeholder="e.g. Children's Tylenol" />
          <Field label="Dose" value={r.dose} onChange={(v) => update(i, { dose: v })} placeholder="5 ml" />
          <Field label="Time" type="time" value={r.time} onChange={(v) => update(i, { time: v })} />
          <button type="button" className="sdp-remove" onClick={() => remove(i)} aria-label="Remove medication">
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      ))}
      <button type="button" className="sdp-add" onClick={add}>
        <Plus /> Add medication
      </button>
    </section>
  );
}