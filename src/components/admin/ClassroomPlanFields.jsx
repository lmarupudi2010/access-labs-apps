import React, { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { useToast } from "@/components/ui/use-toast";
import { Loader2, Save } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

// The two classroom prices, kept on the "Classroom" plan record. Empty means no
// price, and the teachers page then shows no pricing block at all. The record is
// created here the first time a price is saved.
export default function ClassroomPlanFields() {
  const { toast } = useToast();
  const [planId, setPlanId] = useState(null);
  const [monthly, setMonthly] = useState("");
  const [yearly, setYearly] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    base44.entities.Plans
      .list("sort_order", 50)
      .then((rows) => {
        if (cancelled) return;
        const list = rows?.items || rows || [];
        const found = list.find((p) => String(p.name || "").trim().toLowerCase() === "classroom");
        if (!found) return;
        setPlanId(found.id);
        setMonthly(found.monthly_usd > 0 ? found.monthly_usd : "");
        setYearly(found.yearly_usd > 0 ? found.yearly_usd : "");
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const save = async (event) => {
    event.preventDefault();
    setSaving(true);
    const payload = {
      monthly_usd: monthly === "" ? 0 : Number(monthly),
      yearly_usd: yearly === "" ? 0 : Number(yearly),
    };
    try {
      if (planId) {
        await base44.entities.Plans.update(planId, payload);
      } else {
        const created = await base44.entities.Plans.create({
          name: "Classroom",
          is_active: false,
          sort_order: 99,
          ...payload,
        });
        setPlanId(created.id);
      }
      toast({
        title: "Classroom prices saved",
        description:
          payload.monthly_usd > 0 || payload.yearly_usd > 0
            ? "The teachers page now shows them."
            : "Both are empty, so the teachers page shows no price.",
      });
    } catch (e) {
      toast({ title: "Save failed", description: e.message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="mb-8 rounded-2xl border border-border bg-card p-5">
        <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <form onSubmit={save} className="mb-8 rounded-2xl border border-border bg-card p-5">
      <p className="font-bold text-foreground">Classroom plan prices</p>
      <p className="mt-1 text-sm text-muted-foreground">
        Shown on the teachers page only. Both prices are needed: until the monthly and the yearly
        figure are both filled in, the teachers page shows no classroom price at all.
      </p>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor="classroom-monthly" className="text-sm font-medium text-foreground">
            Monthly price (USD)
          </Label>
          <Input
            id="classroom-monthly"
            type="number"
            min="0"
            step="0.01"
            value={monthly}
            onChange={(e) => setMonthly(e.target.value)}
            className="mt-1.5"
            placeholder="Empty"
          />
        </div>
        <div>
          <Label htmlFor="classroom-yearly" className="text-sm font-medium text-foreground">
            Yearly price (USD)
          </Label>
          <Input
            id="classroom-yearly"
            type="number"
            min="0"
            step="0.01"
            value={yearly}
            onChange={(e) => setYearly(e.target.value)}
            className="mt-1.5"
            placeholder="Empty"
          />
        </div>
      </div>
      <button
        type="submit"
        disabled={saving}
        className="mt-4 inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-60"
      >
        {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
        Save classroom prices
      </button>
    </form>
  );
}