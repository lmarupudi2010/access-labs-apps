import React from "react";
import { Stethoscope } from "lucide-react";
import { Field, TextArea, SectionTitle } from "./SickDayField";

export default function SickDayContactsFields({ plan, set }) {
  return (
    <section>
      <SectionTitle icon={Stethoscope}>Doctor &amp; emergency contacts</SectionTitle>
      <div className="sdp-grid2">
        <Field label="Pediatrician / doctor" value={plan.doctor_name} onChange={(v) => set({ doctor_name: v })} placeholder="Dr. Patel" />
        <Field label="Doctor's phone" value={plan.doctor_phone} onChange={(v) => set({ doctor_phone: v })} placeholder="555-0142" />
        <Field label="Emergency contact" value={plan.emergency_contact} onChange={(v) => set({ emergency_contact: v })} placeholder="Name & phone" />
        <Field label="Local emergency number" value={plan.emergency_number} onChange={(v) => set({ emergency_number: v })} placeholder="911 / 112 / 999" />
      </div>
      <div className="mt-4">
        <TextArea
          label="Notes for the caregiver"
          value={plan.notes}
          onChange={(v) => set({ notes: v })}
          placeholder="Allergies, when to call the doctor, anything else…"
          rows={3}
        />
      </div>
    </section>
  );
}