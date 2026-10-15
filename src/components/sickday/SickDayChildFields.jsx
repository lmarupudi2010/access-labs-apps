import React from "react";
import { Baby, Thermometer } from "lucide-react";
import { Field, TextArea, SectionTitle } from "./SickDayField";

export default function SickDayChildFields({ plan, set }) {
  return (
    <section>
      <SectionTitle icon={Baby}>The sick child</SectionTitle>
      <div className="sdp-grid3">
        <Field label="Child's name" value={plan.child_name} onChange={(v) => set({ child_name: v })} placeholder="e.g. Mia" />
        <Field label="Age" value={plan.child_age} onChange={(v) => set({ child_age: v })} placeholder="5 years" />
        <Field label="Date" type="date" value={plan.plan_date} onChange={(v) => set({ plan_date: v })} />
      </div>

      <hr className="sdp-divider" />

      <SectionTitle icon={Thermometer}>Symptoms &amp; temperature</SectionTitle>
      <div className="sdp-grid2">
        <Field label="Temperature" value={plan.temperature} onChange={(v) => set({ temperature: v })} placeholder="e.g. 101.2°F" />
        <Field label="Symptoms started" value={plan.symptom_started} onChange={(v) => set({ symptom_started: v })} placeholder="e.g. last night" />
      </div>
      <div className="mt-4">
        <TextArea
          label="What you're seeing"
          value={plan.symptoms}
          onChange={(v) => set({ symptoms: v })}
          placeholder="Runny nose, mild cough, low energy…"
          rows={3}
        />
      </div>
    </section>
  );
}