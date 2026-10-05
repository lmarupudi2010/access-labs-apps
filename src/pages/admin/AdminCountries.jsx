import React, { useEffect, useMemo, useState } from "react";
import { AlertTriangle, Globe, Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useToast } from "@/components/ui/use-toast";

const EMPTY = {
  name: "",
  iso_code: "",
  emergency_general: "",
  emergency_police: "",
  emergency_fire: "",
  emergency_ambulance: "",
  child_helpline: "",
  traffic_side: "right",
  paper_size: "A4",
  hemisphere: "north",
  region: "",
  default_languages: "",
  verified_source_url: "",
  last_verified_date: "",
};

const REGIONS = [
  "North America",
  "South America",
  "Central America",
  "Caribbean",
  "Europe",
  "Africa",
  "South Asia",
  "East Asia",
  "Southeast Asia",
  "Middle East",
  "Oceania",
];

// Admin manager for the Country reference table that powers the global safety
// section's country experience. A country is flagged "Needs re-verification" when its
// last_verified_date is missing or older than 12 months, so the numbers are
// never quietly stale.
export default function AdminCountries() {
  const { toast } = useToast();
  const [records, setRecords] = useState(null);
  const [editing, setEditing] = useState(null); // a draft row being created/edited
  const [busy, setBusy] = useState(false);

  const load = async () => {
    const rows = await base44.entities.Country.list("name", 200);
    setRecords(rows);
    return rows;
  };

  useEffect(() => {
    load().catch(() => setRecords([]));
  }, []);

  const stale = (record) => {
    const d = record?.last_verified_date;
    if (!d) return true;
    const when = new Date(d).getTime();
    if (Number.isNaN(when)) return true;
    return Date.now() - when > 365 * 24 * 60 * 60 * 1000;
  };

  const staleCount = useMemo(
    () => (records || []).filter(stale).length,
    [records]
  );

  const startNew = () => setEditing({ ...EMPTY, _isNew: true });
  const startEdit = (record) =>
    setEditing({ ...EMPTY, ...record, default_languages: (record.default_languages || []).join(", ") });

  const save = async () => {
    if (!editing) return;
    if (!editing.name.trim() || !editing.iso_code.trim()) {
      toast({ title: "Name and ISO code are required", variant: "destructive" });
      return;
    }
    setBusy(true);
    try {
      const payload = {
        name: editing.name.trim(),
        iso_code: editing.iso_code.trim().toUpperCase(),
        emergency_general: editing.emergency_general.trim(),
        emergency_police: editing.emergency_police.trim(),
        emergency_fire: editing.emergency_fire.trim(),
        emergency_ambulance: editing.emergency_ambulance.trim(),
        child_helpline: editing.child_helpline.trim(),
        traffic_side: editing.traffic_side,
        paper_size: editing.paper_size,
        hemisphere: editing.hemisphere,
        region: editing.region,
        default_languages: editing.default_languages
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
        verified_source_url: editing.verified_source_url.trim(),
        last_verified_date: editing.last_verified_date || null,
      };
      if (editing._isNew) {
        await base44.entities.Country.create(payload);
      } else {
        await base44.entities.Country.update(editing.id, payload);
      }
      await load();
      setEditing(null);
      toast({ title: "Country saved" });
    } catch (e) {
      toast({ title: "Couldn't save that country", description: String(e?.message || ""), variant: "destructive" });
    } finally {
      setBusy(false);
    }
  };

  const remove = async (record) => {
    if (!confirm(`Delete ${record.name}? The safety section will fall back to "Other" for this country.`)) return;
    setBusy(true);
    try {
      await base44.entities.Country.delete(record.id);
      await load();
      toast({ title: "Country deleted" });
    } catch (e) {
      toast({ title: "Couldn't delete that country", variant: "destructive" });
    } finally {
      setBusy(false);
    }
  };

  if (records === null) {
    return (
      <div className="p-8 flex items-center gap-2 text-muted-foreground">
        <Loader2 className="w-4 h-4 animate-spin" /> Loading countries…
      </div>
    );
  }

  return (
    <div className="p-8 space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-extrabold text-foreground">Countries</h1>
          <p className="mt-1 text-muted-foreground">
            The reference table behind the safety section's country experience — emergency numbers,
            paper size, traffic side, hemisphere and region. Visitors never send data here; this is
            public reference data only.
          </p>
          {staleCount > 0 ? (
            <p className="mt-2 inline-flex items-center gap-2 text-sm font-semibold text-coral">
              <AlertTriangle className="w-4 h-4" /> {staleCount} {staleCount === 1 ? "country needs" : "countries need"} re-verification
            </p>
          ) : null}
        </div>
        <button
          type="button"
          onClick={startNew}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary text-primary-foreground font-semibold hover:bg-primary/90 transition-colors"
        >
          <Plus className="w-4 h-4" /> Add country
        </button>
      </div>

      {editing ? (
        <div className="rounded-2xl bg-card border border-border p-6 space-y-4">
          <h2 className="font-bold text-foreground flex items-center gap-2">
            <Globe className="w-4 h-4 text-primary" />
            {editing._isNew ? "New country" : `Edit ${editing.name || ""}`}
          </h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <Field label="Name" value={editing.name} onChange={(v) => setEditing({ ...editing, name: v })} />
            <Field label="ISO code (e.g. IN)" value={editing.iso_code} onChange={(v) => setEditing({ ...editing, iso_code: v })} />
            <Field label="Region" value={editing.region} onChange={(v) => setEditing({ ...editing, region: v })} list="regions" />
            <datalist id="regions">
              {REGIONS.map((r) => <option key={r} value={r} />)}
            </datalist>
            <Field label="Emergency (general)" value={editing.emergency_general} onChange={(v) => setEditing({ ...editing, emergency_general: v })} />
            <Field label="Police" value={editing.emergency_police} onChange={(v) => setEditing({ ...editing, emergency_police: v })} />
            <Field label="Fire" value={editing.emergency_fire} onChange={(v) => setEditing({ ...editing, emergency_fire: v })} />
            <Field label="Ambulance" value={editing.emergency_ambulance} onChange={(v) => setEditing({ ...editing, emergency_ambulance: v })} />
            <Field label="Child helpline (optional)" value={editing.child_helpline} onChange={(v) => setEditing({ ...editing, child_helpline: v })} />
            <SelectField label="Traffic side" value={editing.traffic_side} onChange={(v) => setEditing({ ...editing, traffic_side: v })} options={[{ value: "left", label: "Left" }, { value: "right", label: "Right" }]} />
            <SelectField label="Paper size" value={editing.paper_size} onChange={(v) => setEditing({ ...editing, paper_size: v })} options={[{ value: "A4", label: "A4" }, { value: "Letter", label: "US Letter" }]} />
            <SelectField label="Hemisphere" value={editing.hemisphere} onChange={(v) => setEditing({ ...editing, hemisphere: v })} options={[{ value: "north", label: "North" }, { value: "south", label: "South" }]} />
            <Field label="Default languages (comma-separated)" value={editing.default_languages} onChange={(v) => setEditing({ ...editing, default_languages: v })} />
            <Field label="Verified source URL" value={editing.verified_source_url} onChange={(v) => setEditing({ ...editing, verified_source_url: v })} />
            <Field label="Last verified date" type="date" value={editing.last_verified_date} onChange={(v) => setEditing({ ...editing, last_verified_date: v })} />
          </div>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={save}
              disabled={busy}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary text-primary-foreground font-semibold hover:bg-primary/90 disabled:opacity-60 transition-colors"
            >
              {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Pencil className="w-4 h-4" />}
              {editing._isNew ? "Create country" : "Save changes"}
            </button>
            <button
              type="button"
              onClick={() => setEditing(null)}
              className="px-4 py-2.5 rounded-xl bg-muted text-foreground font-semibold hover:bg-muted/70 transition-colors"
            >
              Cancel
            </button>
          </div>
        </div>
      ) : null}

      {records.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-muted/40 p-10 text-center text-muted-foreground">
          No countries yet. Add the ones you want the safety section to support — visitors whose
          country isn't listed fall back to “Other” with manual number entry.
        </div>
      ) : (
        <div className="space-y-3">
          {records.map((record) => (
            <div key={record.id} className="rounded-2xl bg-card border border-border p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-bold text-foreground">{record.name}</h3>
                    <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-muted text-muted-foreground">
                      {record.iso_code}
                    </span>
                    {stale(record) ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-coral/10 text-coral">
                        <AlertTriangle className="w-3 h-3" /> Needs re-verification
                      </span>
                    ) : null}
                  </div>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {record.emergency_general || "—"} · {record.traffic_side} side · {record.paper_size} · {record.hemisphere} · {record.region || "no region"}
                  </p>
                  {record.last_verified_date ? (
                    <p className="mt-0.5 text-xs text-muted-foreground">Verified {record.last_verified_date}</p>
                  ) : (
                    <p className="mt-0.5 text-xs text-coral">Never verified</p>
                  )}
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => startEdit(record)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-border text-foreground font-semibold hover:bg-muted transition-colors"
                  >
                    <Pencil className="w-3.5 h-3.5" /> Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => remove(record)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-border text-destructive font-semibold hover:bg-destructive/5 transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Delete
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function Field({ label, value, onChange, type = "text", list }) {
  return (
    <label className="block">
      <span className="text-xs font-bold uppercase tracking-wide text-muted-foreground">{label}</span>
      <input
        type={type}
        value={value || ""}
        list={list}
        onChange={(e) => onChange(e.target.value)}
        className="mt-1 w-full px-3 py-2 rounded-xl border border-border bg-background focus:border-primary outline-none"
      />
    </label>
  );
}

function SelectField({ label, value, onChange, options }) {
  return (
    <label className="block">
      <span className="text-xs font-bold uppercase tracking-wide text-muted-foreground">{label}</span>
      <select
        value={value || ""}
        onChange={(e) => onChange(e.target.value)}
        className="mt-1 w-full px-3 py-2 rounded-xl border border-border bg-background focus:border-primary outline-none"
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>{o.label}</option>
        ))}
      </select>
    </label>
  );
}