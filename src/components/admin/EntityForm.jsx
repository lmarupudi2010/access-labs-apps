import React, { useState, useEffect } from "react";
import AdminField from "@/components/admin/AdminField";
import { readSlug } from "@/lib/readSlug";

// Slug must follow the printed QR rule (src/lib/readSlug.js) so /read/{slug}
// always resolves for books saved from the admin screens.
const slugify = readSlug;

export default function EntityForm({ fields, initialValues, onSubmit, onCancel, submitting }) {
  const [values, setValues] = useState(initialValues);
  const [errors, setErrors] = useState({});

  useEffect(() => {
    setValues(initialValues);
    setErrors({});
  }, [initialValues]);

  const set = (name, v) => {
    setValues((p) => {
      const next = { ...p, [name]: v };
      for (const f of fields) {
        if (f.deriveFrom === name && !hasTextValue(next[f.name])) {
          next[f.name] = f.derive ? f.derive(v) : v;
        }
      }
      return next;
    });
  };

  const validate = () => {
    const e = {};
    for (const f of fields) {
      const v = values[f.name];
      if (f.required && f.type !== "boolean" && !hasTextValue(v)) {
        e[f.name] = `${f.label} is required.`;
      }
      if (f.type === "number" && hasTextValue(v) && isNaN(Number(v))) {
        e[f.name] = `${f.label} must be a number.`;
      }
    }
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const submit = (ev) => {
    ev.preventDefault();
    if (!validate()) return;
    const cleaned = { ...values };
    for (const f of fields) {
      if (f.type === "number" && cleaned[f.name] === "") cleaned[f.name] = null;
    }
    onSubmit(cleaned);
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      {fields.map((f) => (
        <AdminField key={f.name} field={f} value={values[f.name]} onChange={(v) => set(f.name, v)} error={errors[f.name]} />
      ))}
      <div className="flex justify-end gap-2 pt-2">
        <button
          type="button"
          onClick={onCancel}
          className="px-4 py-2.5 rounded-xl border border-border bg-card text-sm font-semibold hover:bg-muted"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={submitting}
          className="px-5 py-2.5 rounded-xl bg-primary text-primary-foreground text-sm font-semibold hover:bg-primary/90 disabled:opacity-60"
        >
          {submitting ? "Saving…" : "Save"}
        </button>
      </div>
    </form>
  );
}

function hasTextValue(v) {
  return v != null && String(v).trim() !== "";
}