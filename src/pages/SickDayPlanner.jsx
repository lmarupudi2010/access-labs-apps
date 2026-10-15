import React, { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ChevronRight, Printer, Save } from "lucide-react";
import { useToast } from "@/components/ui/use-toast";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import PageShell from "@/components/layout/PageShell";
import PageLoader from "@/components/layout/PageLoader";
import { applySeo } from "@/lib/seo";
import { loadPlan, savePlan } from "@/lib/sickDayPlan";
import SickDayHero from "@/components/sickday/SickDayHero";
import SickDayChildFields from "@/components/sickday/SickDayChildFields";
import MedicationRows from "@/components/sickday/MedicationRows";
import CaregiverRows from "@/components/sickday/CaregiverRows";
import SickDayContactsFields from "@/components/sickday/SickDayContactsFields";

const EMPTY = {
  child_name: "",
  child_age: "",
  plan_date: "",
  temperature: "",
  symptom_started: "",
  symptoms: "",
  medications: [],
  caregivers: [],
  doctor_name: "",
  doctor_phone: "",
  emergency_contact: "",
  emergency_number: "",
  notes: "",
};

const today = () => new Date().toISOString().slice(0, 10);

export default function SickDayPlanner() {
  const { toast } = useToast();
  const { setting, loading: settingLoading } = useSiteSetting();
  const [plan, setPlan] = useState(EMPTY);
  const [planId, setPlanId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    applySeo({
      title: "Sick Day Care Planner",
      description:
        "A calm, private planner for a sick day at home — track symptoms, medications and the caregiver schedule, then print it for a caregiver or doctor.",
      path: "/sick-day-planner",
    });
    (async () => {
      try {
        const existing = await loadPlan();
        if (existing) {
          setPlanId(existing.id);
          setPlan({ ...EMPTY, ...existing });
        } else {
          setPlan({ ...EMPTY, plan_date: today() });
        }
      } catch {
        setPlan({ ...EMPTY, plan_date: today() });
      }
      setLoading(false);
    })();
  }, []);

  const set = useCallback((patch) => setPlan((p) => ({ ...p, ...patch })), []);

  const save = async () => {
    setSaving(true);
    try {
      const id = await savePlan(planId, plan);
      if (id) setPlanId(id);
      toast({ title: "Saved to your family profile" });
    } catch {
      toast({ title: "Couldn't save your plan", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  if (settingLoading || loading) return <PageLoader />;

  return (
    <PageShell setting={setting}>
      <div className="sdp-page">
        <nav className="sdp-crumb sdp-in">
          <Link to="/">Home</Link>
          <ChevronRight className="w-3.5 h-3.5" />
          <Link to="/safety">Family Safety Corner</Link>
          <ChevronRight className="w-3.5 h-3.5" />
          <span style={{ color: "#24403f" }}>Sick Day Planner</span>
        </nav>

        <SickDayHero />

        <section className="sdp-sec sdp-in sdp-d2">
          <h2>Your sick day plan</h2>
          <p className="sdp-sub">
            Fill it in as the day goes. It saves privately to your family profile so you can come
            back and update it, and prints cleanly for a caregiver or doctor.
          </p>
          <div className="sdp-card">
            <SickDayChildFields plan={plan} set={set} />
            <hr className="sdp-divider" />
            <MedicationRows medications={plan.medications} set={set} />
            <hr className="sdp-divider" />
            <CaregiverRows caregivers={plan.caregivers} set={set} />
            <hr className="sdp-divider" />
            <SickDayContactsFields plan={plan} set={set} />

            <div className="sdp-actions sdp-no-print">
              <button type="button" className="sdp-btn" onClick={save} disabled={saving}>
                <Save className="w-4 h-4" /> {saving ? "Saving…" : "Save plan"}
              </button>
              <button type="button" className="sdp-btn sdp-btn-ghost" onClick={() => window.print()}>
                <Printer className="w-4 h-4" /> Print / Save as PDF
              </button>
            </div>
          </div>
        </section>
      </div>
    </PageShell>
  );
}