import { base44 } from "@/api/base44Client";

// One sick-day plan per family. The plan is loaded by created_by_id (RLS already
// restricts reads to the owner's records), and saved back to the same record so
// a family can reopen and update it through the day.

export function toPayload(plan) {
  return {
    child_name: plan.child_name || "",
    child_age: plan.child_age || "",
    plan_date: plan.plan_date || "",
    temperature: plan.temperature || "",
    symptom_started: plan.symptom_started || "",
    symptoms: plan.symptoms || "",
    medications: Array.isArray(plan.medications) ? plan.medications : [],
    caregivers: Array.isArray(plan.caregivers) ? plan.caregivers : [],
    doctor_name: plan.doctor_name || "",
    doctor_phone: plan.doctor_phone || "",
    emergency_contact: plan.emergency_contact || "",
    emergency_number: plan.emergency_number || "",
    notes: plan.notes || "",
  };
}

export async function loadPlan() {
  const page = await base44.entities.SickDayPlan.filter(
    {},
    { sort: "-created_date", limit: 1 }
  );
  const items = (page && page.items) || [];
  return items[0] || null;
}

export async function savePlan(planId, plan) {
  const payload = toPayload(plan);
  if (planId) {
    await base44.entities.SickDayPlan.update(planId, payload);
    return planId;
  }
  const created = await base44.entities.SickDayPlan.create(payload);
  return created?.id || null;
}