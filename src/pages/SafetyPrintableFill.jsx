import React, { useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, Download, Eraser, FileText } from "lucide-react";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import PageShell from "@/components/layout/PageShell";
import PageLoader from "@/components/layout/PageLoader";
import FillField from "@/components/printables/FillField";
import useCountryContext from "@/hooks/useCountryContext";
import {
  allFormFields,
  emptyValues,
  findSafetyFillForm,
} from "@/config/safetyFillForms";
import { buildSafetyPdf, safetyPdfFileName } from "@/lib/safetyFillPdf";
import { SP_MODES, SP_PAPERS, PRINT_TIPS } from "@/lib/safetyPrintables";
import { applySeo } from "@/lib/seo";

// The in-browser fill-in tools, laid out as a split live console: the form on
// the left, a live paper preview on the right. Everything typed here lives in
// component state and is drawn into a PDF by the jsPDF code in
// src/lib/safetyFillPdf.js — this page never sends a value anywhere. The only
// network activity on it is the site's own header/footer settings and the
// public Country reference table (which carries emergency numbers, not
// anything the visitor typed).
export default function SafetyPrintableFill() {
  const { formId } = useParams();
  const { setting, loading: settingLoading } = useSiteSetting();
  const ctx = useCountryContext();
  const form = findSafetyFillForm(formId);
  const [values, setValues] = useState({});
  const [paper, setPaper] = useState("a4");
  const paperTouchedRef = useRef(false);
  const [mode, setMode] = useState("colour");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");

  const country = useMemo(
    () => ctx.current || { code: "OTHER", label: "Other", numbers: [] },
    [ctx.current]
  );

  useEffect(() => {
    if (!form) return;
    const base = emptyValues(form);
    for (const number of country.numbers) base[number.key] = number.value;
    setValues(base);
    setNote("");
    setError("");
    applySeo({
      title: `${form.title} — fill in and print`,
      description: form.blurb,
      path: `/safety-printables/fill/${form.id}`,
      type: "website",
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [form]);

  // Default the paper size to the visitor's country until they pick one.
  useEffect(() => {
    if (!paperTouchedRef.current) setPaper(ctx.paperSize);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ctx.paperSize]);

  const handleChange = (key, value) => setValues((prev) => ({ ...prev, [key]: value }));

  const chooseCountry = (code) => {
    ctx.setCode(code);
    setValues((prev) => {
      const updated = { ...prev };
      // Clear every known emergency-number key, then refill for the new country.
      const allKeys = new Set(ctx.countries.flatMap((c) => c.numbers.map((n) => n.key)));
      for (const k of allKeys) updated[k] = "";
      const next = ctx.countries.find((c) => c.code === code);
      for (const number of next?.numbers || []) updated[number.key] = number.value;
      return updated;
    });
  };

  const choosePaper = (value) => {
    paperTouchedRef.current = true;
    setPaper(value);
  };

  const clearForm = () => {
    setValues(
      Object.fromEntries(
        allFormFields(form).map((field) => [
          field.key,
          country.numbers.find((n) => n.key === field.key)?.value || "",
        ])
      )
    );
    setError("");
    setNote("Form cleared.");
  };

  const download = () => {
    setError("");
    setNote("");
    try {
      const blob = buildSafetyPdf({ form, values, country, paper, mode });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = safetyPdfFileName(form, paper, mode);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 3000);
      setNote("Your PDF is in your downloads.");
    } catch {
      setError("We couldn't build the PDF in this browser. Please try again.");
    }
  };

  if (settingLoading) return <PageLoader />;

  if (!form) {
    return (
      <PageShell setting={setting}>
        <div className="container-pad mx-auto max-w-2xl py-16">
          <div className="rounded-2xl border border-dashed border-border bg-muted/40 p-12 text-center">
            <FileText className="w-9 h-9 text-muted-foreground/40 mx-auto mb-3" strokeWidth={1.5} />
            <h1 className="text-2xl font-extrabold text-foreground">
              That fill-in sheet doesn't exist
            </h1>
            <p className="mt-2 text-muted-foreground">
              It may have been renamed, or the link is out of date.
            </p>
            <Link
              to="/safety-printables"
              className="mt-5 inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-primary text-primary-foreground font-semibold hover:bg-primary/90 transition-colors"
            >
              <ArrowLeft className="w-4 h-4" /> All safety printables
            </Link>
          </div>
        </div>
      </PageShell>
    );
  }

  // The country's emergency numbers are editable fields of their own, so they
  // are counted alongside the sheet's own fields.
  const emergencyFields = form.countryNumbers
    ? country.numbers.map((number) => ({
        key: number.key,
        label: number.label,
        type: "text",
        placeholder: number.value || "Type the number",
      }))
    : [];
  const countedFields = [...emergencyFields, ...allFormFields(form)];
  const filled = countedFields.filter((field) => (values[field.key] || "").trim()).length;
  const total = countedFields.length;
  const pct = total ? Math.round((filled / total) * 100) : 0;

  return (
    <PageShell setting={setting}>
      <div className="sg-page">
        <header className="sg-top">
          <Link to="/safety-printables" className="sg-back">
            <ArrowLeft className="w-4 h-4" /> Back to safety printables
          </Link>
          <div className="sg-badge">
            <span className="sg-lock" />
            <span>Your information never leaves this device.</span>
          </div>
        </header>

        <main className="sg-workspace">
          <section className="sg-left">
            <div className="sg-intro">
              <h1>{form.title}</h1>
              <p>{form.blurb}</p>
              <p className="sg-ages">{form.ages}</p>
            </div>

            {form.countryNumbers ? (
              <section className="sg-country">
                <div className="sg-label">Where do you live?</div>
                <label className="sg-select">
                  <select value={ctx.code} onChange={(e) => chooseCountry(e.target.value)}>
                    {ctx.countries.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                  <i className="sg-chev" />
                </label>
                <p className="sg-hint">
                  We use this only to fill in the emergency numbers below. You can edit them.
                </p>
              </section>
            ) : null}

            <section className="sg-privacy">
              <span className="sg-lock" />
              <div>
                <strong>Your information never leaves this device.</strong>
                <p>
                  Everything you type stays in this browser tab and goes straight into the PDF. It is
                  not uploaded, not saved to an account, not logged and not emailed — close the tab and it is
                  gone. You can also print it blank and fill it in by hand.
                </p>
              </div>
            </section>

            <section className="sg-fieldbox">
              {emergencyFields.length > 0 ? (
                <div className="sg-group">
                  <h2>In an emergency, call</h2>
                  <div className="sg-fields">
                    {emergencyFields.map((field) => (
                      <FillField
                        key={`${country.code}-${field.key}`}
                        field={field}
                        value={values[field.key] || ""}
                        onChange={handleChange}
                      />
                    ))}
                  </div>
                  {country.numbers.length === 0 ? (
                    <p className="sg-hint">
                      No emergency numbers are listed for this country yet — type yours in below.
                    </p>
                  ) : null}
                </div>
              ) : null}
              {form.sections.map((section) => (
                <div className="sg-group" key={section.title}>
                  <h2>{section.title}</h2>
                  <div className="sg-fields">
                    {section.fields.map((field) => (
                      <FillField
                        key={field.key}
                        field={{ ...field, type: "text" }}
                        value={values[field.key]}
                        onChange={handleChange}
                      />
                    ))}
                  </div>
                </div>
              ))}
            </section>

            <section className="sg-tips">
              <h2>Before you print</h2>
              <ul>
                {PRINT_TIPS.map((tip) => (
                  <li key={tip}>
                    <span className="sg-dot" />
                    <span>{tip}</span>
                  </li>
                ))}
              </ul>
            </section>

            {note ? <p className="sg-note">{note}</p> : null}
            {error ? <p className="sg-error">{error}</p> : null}
          </section>

          <section className="sg-right">
            <div className="sg-preview">
              <div className="sg-preview-head">
                <h2>Live preview</h2>
                <div className="sg-paper-controls">
                  {SP_PAPERS.map((option) => (
                    <button
                      key={option.value}
                      type="button"
                      className={`sg-control ${paper === option.value ? "active" : ""}`}
                      onClick={() => choosePaper(option.value)}
                      aria-pressed={paper === option.value}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="sg-status">
                <span className="sg-status-dot" />
                {total ? `${filled} of ${total} filled · ${pct}%` : "Ready to print"}
              </div>
              <div className="sg-paper-stage">
                <div className={`sg-paper ${paper === "letter" ? "letter" : ""}`}>
                  <div className="sg-paper-title">{form.title}</div>
                  <div className="sg-paper-lines">
                    <div className="sg-paper-line" />
                    <div className="sg-paper-line short" />
                    <div className="sg-paper-rule" />
                    <div className="sg-paper-boxes">
                      <div className="sg-paper-box" />
                      <div className="sg-paper-box" />
                    </div>
                    <div className="sg-paper-line mid" />
                    <div className="sg-paper-line" />
                    <div className="sg-paper-line short" />
                    <div className="sg-paper-rule" />
                    <div className="sg-paper-line" />
                    <div className="sg-paper-line mid" />
                    <div className="sg-paper-line" />
                    <div className="sg-paper-line short" />
                  </div>
                </div>
              </div>
              <p className="sg-hint">
                Three pages: your sheet, its cut-out cards, and how to use it.
              </p>
            </div>

            <div className="sg-actions">
              <div className="sg-options">
                <div className="sg-option">
                  <div className="sg-option-title">Paper size</div>
                  <div className="sg-seg">
                    {SP_PAPERS.map((option) => (
                      <button
                        key={option.value}
                        type="button"
                        className={paper === option.value ? "on" : ""}
                        onClick={() => choosePaper(option.value)}
                        aria-pressed={paper === option.value}
                      >
                        {option.label}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="sg-option">
                  <div className="sg-option-title">Ink</div>
                  <div className="sg-seg">
                    {SP_MODES.map((option) => (
                      <button
                        key={option.value}
                        type="button"
                        className={mode === option.value ? "on" : ""}
                        onClick={() => setMode(option.value)}
                        aria-pressed={mode === option.value}
                      >
                        {option.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
              <div className="sg-buttons">
                <button type="button" className="sg-action download" onClick={download}>
                  <Download className="w-4 h-4" /> Download 3-page PDF
                </button>
                <button type="button" className="sg-action clear" onClick={clearForm}>
                  <Eraser className="w-4 h-4" /> Clear form
                </button>
              </div>
            </div>
          </section>
        </main>
      </div>
    </PageShell>
  );
}