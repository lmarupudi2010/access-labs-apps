import React, { useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, Download, Eraser, FileText, Lock, Printer } from "lucide-react";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import PageShell from "@/components/layout/PageShell";
import PageLoader from "@/components/layout/PageLoader";
import FillField from "@/components/printables/FillField";
import CountrySelector from "@/components/safety/CountrySelector";
import useCountryContext from "@/hooks/useCountryContext";
import {
  allFormFields,
  emptyValues,
  findSafetyFillForm,
} from "@/config/safetyFillForms";
import { buildSafetyPdf, safetyPdfFileName } from "@/lib/safetyFillPdf";
import { SP_MODES, SP_PAPERS, PRINT_TIPS } from "@/lib/safetyPrintables";
import { applySeo } from "@/lib/seo";

// The in-browser fill-in tools. Everything typed here lives in component state
// and is drawn into a PDF by the jsPDF code in src/lib/safetyFillPdf.js — this
// page never sends a value anywhere. The only network activity on it is the
// site's own header/footer settings and the public Country reference table
// (which carries emergency numbers, not anything the visitor typed).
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

  return (
    <PageShell setting={setting}>
      <div className="container-pad mx-auto max-w-3xl py-10">
        <Link
          to="/safety-printables"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline"
        >
          <ArrowLeft className="w-4 h-4" /> Back to safety printables
        </Link>

        <header className="mt-6">
          <h1 className="font-display text-3xl md:text-4xl font-extrabold text-foreground leading-tight">
            {form.title}
          </h1>
          <p className="mt-2 text-muted-foreground">{form.blurb}</p>
          <p className="mt-3 text-sm text-muted-foreground">
            {form.ages} · {filled} of {total} filled
          </p>
        </header>

        <div className="mt-6 rounded-2xl border border-primary/25 bg-primary/5 p-5">
          <div className="flex items-center gap-2 font-bold text-primary">
            <Lock className="w-4 h-4" /> Your information never leaves this device.
          </div>
          <p className="mt-2 text-sm text-muted-foreground leading-relaxed">
            Everything you type stays in this browser tab and goes straight into the PDF. It is not
            uploaded, not saved to an account, not logged and not emailed — close the tab and it is
            gone. You can also print it blank and fill it in by hand.
          </p>
        </div>

        {form.countryNumbers ? (
          <div className="mt-6">
            <label className="block text-sm font-semibold text-foreground mb-1.5" htmlFor="country">
              Where do you live?
            </label>
            <CountrySelector
              id="country"
              value={ctx.code}
              onChange={chooseCountry}
              options={ctx.countries.map((c) => ({ code: c.code, label: c.label }))}
            />
            <p className="mt-2 text-sm text-muted-foreground">
              We use this only to fill in the emergency numbers below. You can edit them.
            </p>
          </div>
        ) : null}

        <div className="mt-8 space-y-8 rounded-2xl bg-card border border-border soft-shadow p-5 md:p-7">
          {emergencyFields.length > 0 ? (
            <section>
              <h2 className="font-bold text-foreground mb-3">In an emergency, call</h2>
              <div className="grid sm:grid-cols-2 gap-4">
                {emergencyFields.map((field) => (
                  <FillField
                    key={`${country.code}-${field.key}`}
                    field={field}
                    value={values[field.key] || ""}
                    onChange={handleChange}
                  />
                ))}
              </div>
              {emergencyFields.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  No emergency numbers are listed for this country yet — type yours in below.
                </p>
              ) : null}
            </section>
          ) : null}
          {form.sections.map((section) => (
            <section key={section.title}>
              <h2 className="font-bold text-foreground mb-3">{section.title}</h2>
              <div className="grid sm:grid-cols-2 gap-4">
                {section.fields.map((field) => (
                  <FillField
                    key={field.key}
                    field={{ ...field, type: "text" }}
                    value={values[field.key]}
                    onChange={handleChange}
                  />
                ))}
              </div>
            </section>
          ))}
        </div>

        <div className="mt-6 flex flex-col sm:flex-row gap-5 sm:items-end sm:justify-between">
          <div className="flex flex-wrap gap-5">
            <div>
              <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground mb-2">
                Paper size
              </p>
              <div className="inline-flex rounded-xl border border-border overflow-hidden">
                {SP_PAPERS.map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => choosePaper(option.value)}
                    aria-pressed={paper === option.value}
                    className={`px-4 py-2.5 text-sm font-semibold transition-colors ${
                      paper === option.value
                        ? "bg-primary text-primary-foreground"
                        : "bg-card text-foreground hover:bg-muted"
                    }`}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground mb-2">
                Ink
              </p>
              <div className="inline-flex rounded-xl border border-border overflow-hidden">
                {SP_MODES.map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => setMode(option.value)}
                    aria-pressed={mode === option.value}
                    className={`px-4 py-2.5 text-sm font-semibold transition-colors ${
                      mode === option.value
                        ? "bg-primary text-primary-foreground"
                        : "bg-card text-foreground hover:bg-muted"
                    }`}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={download}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-coral text-coral-foreground font-semibold hover:bg-coral/90 transition-colors"
            >
              <Download className="w-4 h-4" /> Download PDF
            </button>
            <button
              type="button"
              onClick={clearForm}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-muted text-foreground font-semibold hover:bg-muted/70 transition-colors"
            >
              <Eraser className="w-4 h-4" /> Clear form
            </button>
          </div>
        </div>

        {note ? <p className="mt-4 text-sm font-semibold text-primary">{note}</p> : null}
        {error ? <p className="mt-4 text-sm text-destructive">{error}</p> : null}

        <section className="mt-10">
          <h2 className="flex items-center gap-2 font-display text-xl font-extrabold text-foreground">
            <Printer className="w-5 h-5 text-primary" /> Before you print
          </h2>
          <ul className="mt-3 space-y-2">
            {PRINT_TIPS.map((tip) => (
              <li key={tip} className="flex items-start gap-2.5 text-foreground/80">
                <span className="mt-2 w-1.5 h-1.5 rounded-full bg-accent shrink-0" />
                <span>{tip}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </PageShell>
  );
}