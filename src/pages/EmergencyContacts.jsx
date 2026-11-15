import React, { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Download, Eraser, Printer } from "lucide-react";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import PageShell from "@/components/layout/PageShell";
import PageLoader from "@/components/layout/PageLoader";
import FillField from "@/components/printables/FillField";
import ContactListEditor from "@/components/emergency/ContactListEditor";
import ContactPreview from "@/components/emergency/ContactPreview";
import ContactSheetDownloads from "@/components/emergency/ContactSheetDownloads";
import { base44 } from "@/api/base44Client";
import useCountryContext from "@/hooks/useCountryContext";
import {
  EMERGENCY_SLOTS,
  FAMILY_FIELDS,
  NOTES_FIELDS,
  buildContactCard,
  buildContactSheet,
  newContacts,
} from "@/config/emergencyContacts";
import { buildSafetyPdf, safetyPdfFileName } from "@/lib/safetyFillPdf";
import { SP_MODES, SP_PAPERS } from "@/lib/safetyPrintables";
import { applySeo } from "@/lib/seo";

const BLANK_VALUES = {
  family_name: "",
  home_address: "",
  children: "",
  medical_notes: "",
  meeting_point: "",
  other_notes: "",
};

// The Family Contact List generator: one page where a family types the people
// they would actually call, then prints either a full fridge sheet or a
// wallet-size card for a school bag. Everything stays in this tab — the PDF is
// drawn on the device by src/lib/safetyFillPdf.js, so no name, number or note is
// ever uploaded, saved to an account or emailed.
export default function EmergencyContacts() {
  const { setting, loading: settingLoading } = useSiteSetting();
  const ctx = useCountryContext();
  const [values, setValues] = useState(BLANK_VALUES);
  const [contacts, setContacts] = useState(() => newContacts(3));
  const [format, setFormat] = useState("fridge");
  const [paper, setPaper] = useState("a4");
  const paperTouchedRef = useRef(false);
  const [mode, setMode] = useState("colour");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [sheetRecord, setSheetRecord] = useState(null);

  const country = useMemo(
    () => ctx.current || { code: "OTHER", label: "Other", numbers: [] },
    [ctx.current]
  );

  useEffect(() => {
    applySeo({
      title: "Family Emergency Contact List — make your own for the fridge or the bag",
      description:
        "Build your own family emergency contact list: add the people you would call, print a fridge sheet or a wallet-size card for the school bag. Free, and nothing is stored.",
      path: "/emergency-contacts",
      type: "website",
    });
  }, []);

  // The same sheet already exists as a finished printable. Load it so its
  // ready-made PDF files can be offered beside the generator.
  useEffect(() => {
    let cancelled = false;
    base44.entities.SafetyPrintable
      .filter({ slug: "family-emergency-contacts", status: "published" }, { limit: 1 })
      .then((page) => {
        if (!cancelled) setSheetRecord((page?.items || [])[0] || null);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  // Seed the country's emergency numbers into the sheet, without overwriting
  // anything the family has already typed over.
  useEffect(() => {
    if (!country.numbers.length) return;
    setValues((prev) => {
      const next = { ...prev };
      for (const number of country.numbers) {
        if (!(next[number.key] || "").trim()) next[number.key] = number.value;
      }
      return next;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [country.code, country.numbers.length]);

  // Default the paper size to the visitor's country until they pick one.
  useEffect(() => {
    if (!paperTouchedRef.current) setPaper(ctx.paperSize);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ctx.paperSize]);

  const handleChange = (key, value) => setValues((prev) => ({ ...prev, [key]: value }));

  const chooseCountry = (code) => {
    ctx.setCode(code);
    const next = ctx.countries.find((c) => c.code === code);
    setValues((prev) => {
      const updated = { ...prev };
      for (const slot of EMERGENCY_SLOTS) updated[slot.key] = "";
      for (const number of next?.numbers || []) updated[number.key] = number.value;
      return updated;
    });
  };

  const choosePaper = (value) => {
    paperTouchedRef.current = true;
    setPaper(value);
  };

  const clearAll = () => {
    const seeded = Object.fromEntries(EMERGENCY_SLOTS.map((slot) => [slot.key, ""]));
    for (const number of country.numbers) seeded[number.key] = number.value;
    setValues({ ...BLANK_VALUES, ...seeded });
    setContacts(newContacts(3));
    setError("");
    setNote("Cleared — nothing was saved.");
  };

  // Both builders hand back the form and the value map it reads, so the family's
  // own contact numbers land in the rows they belong to.
  const buildPdf = () => {
    const built =
      format === "bag"
        ? buildContactCard({ values, contacts, emergency: emergencyShown })
        : buildContactSheet({ values, contacts });
    return {
      form: built.form,
      blob: buildSafetyPdf({
        form: built.form,
        values: built.printValues,
        country: { ...country, numbers: emergencyShown },
        paper,
        mode,
      }),
    };
  };

  const download = () => {
    setError("");
    setNote("");
    try {
      const { form, blob } = buildPdf();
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

  const print = () => {
    setError("");
    setNote("");
    try {
      const { blob } = buildPdf();
      const url = URL.createObjectURL(blob);
      const opened = window.open(url, "_blank");
      if (!opened) {
        setError("Your browser blocked the print window. Use Download PDF instead.");
        return;
      }
      window.setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch {
      setError("We couldn't build the PDF in this browser. Please try again.");
    }
  };

  if (settingLoading) return <PageLoader />;

  // Always the same six slots, prefilled from the chosen country, so a family
  // can type numbers for a country we have none listed for.
  const emergencyFields = EMERGENCY_SLOTS.map((slot) => {
    const fromCountry = country.numbers.find((number) => number.key === slot.key);
    return {
      key: slot.key,
      label: slot.label,
      type: "text",
      placeholder: fromCountry?.value || slot.placeholder,
    };
  });
  const emergencyShown = EMERGENCY_SLOTS.map((slot) => ({
    key: slot.key,
    label: slot.label,
    value: (values[slot.key] || "").trim(),
  })).filter((number) => number.value);

  return (
    <PageShell setting={setting}>
      <div className="sg-page">
        <header className="sg-top">
          <Link to="/safety" className="sg-back">
            <ArrowLeft className="w-4 h-4" /> Back to the Safety Corner
          </Link>
          <div className="sg-badge">
            <span className="sg-lock" />
            <span>Your information never leaves this device.</span>
          </div>
        </header>

        <main className="sg-workspace">
          <section className="sg-left">
            <div className="sg-intro">
              <h1>Your family's own emergency contact list</h1>
              <p>
                Type in the people you would really call, then print one of two things: a full sheet
                for the fridge, or a wallet-size card for a school bag. Change it whenever someone's
                number changes — you can print a fresh copy in a minute.
              </p>
              <p className="sg-ages">All ages · Free · Nothing saved or sent</p>
            </div>

            <section className="sg-country">
              <div className="sg-label">Where do you live?</div>
              <label className="sg-select">
                <select value={ctx.code} onChange={(event) => chooseCountry(event.target.value)}>
                  {ctx.countries.map((option) => (
                    <option key={option.code} value={option.code}>
                      {option.label}
                    </option>
                  ))}
                </select>
                <i className="sg-chev" />
              </label>
              <p className="sg-hint">
                We use this only to fill in the emergency numbers below. You can edit every one of
                them.
              </p>
            </section>

            <section className="sg-privacy">
              <span className="sg-lock" />
              <div>
                <strong>Your names and numbers stay in this tab.</strong>
                <p>
                  Everything you type goes straight into the PDF on your own device. It is not
                  uploaded, not saved to an account, not logged and not emailed — close the tab and
                  it is gone. Nothing here ever mentions your family to anyone else.
                </p>
              </div>
            </section>

            <section className="sg-fieldbox">
              <div className="sg-group">
                <h2>In an emergency, call</h2>
                <div className="sg-fields">
                  {emergencyFields.map((field) => (
                    <FillField
                      key={field.key}
                      field={field}
                      value={values[field.key] || ""}
                      onChange={handleChange}
                    />
                  ))}
                </div>
                <p className="sg-hint">
                  {country.numbers.length
                    ? `Filled in for ${country.label}. Change any number to the local one you would dial.`
                    : `We don't have numbers listed for ${country.label} yet — type the ones you would dial.`}
                </p>
              </div>

              <div className="sg-group">
                <h2>Your family</h2>
                <div className="sg-fields">
                  {FAMILY_FIELDS.map((field) => (
                    <FillField
                      key={field.key}
                      field={{ ...field, type: "text" }}
                      value={values[field.key] || ""}
                      onChange={handleChange}
                    />
                  ))}
                </div>
              </div>

              <div className="sg-group">
                <h2>People to call</h2>
                <p className="sg-hint mb-3">
                  Parents, grandparents, a trusted neighbour, the doctor — whoever your family would
                  ring first.
                </p>
                <ContactListEditor contacts={contacts} onChange={setContacts} />
              </div>

              <div className="sg-group">
                <h2>Good to know</h2>
                <div className="sg-fields">
                  {NOTES_FIELDS.map((field) => (
                    <FillField
                      key={field.key}
                      field={{ ...field, type: "text" }}
                      value={values[field.key] || ""}
                      onChange={handleChange}
                    />
                  ))}
                </div>
              </div>
            </section>
          </section>

          <section className="sg-right">
            <ContactPreview values={values} contacts={contacts} emergency={emergencyShown} />

            <div className="flex flex-col gap-4">
              <div className="sg-options">
                <div className="sg-option">
                  <div className="sg-option-title">What to print</div>
                  <div className="sg-seg">
                    <button
                      type="button"
                      className={format === "fridge" ? "on" : ""}
                      onClick={() => setFormat("fridge")}
                      aria-pressed={format === "fridge"}
                    >
                      Fridge sheet
                    </button>
                    <button
                      type="button"
                      className={format === "bag" ? "on" : ""}
                      onClick={() => setFormat("bag")}
                      aria-pressed={format === "bag"}
                    >
                      Bag card
                    </button>
                  </div>
                </div>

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

              <p className="sg-hint">
                {format === "fridge"
                  ? "A full page of everyone to call — print it and stick it on the fridge."
                  : "Small cut-out cards, about 85 × 54 mm — one for a school bag, one to spare."}
              </p>

              <div className="sg-buttons">
                <button type="button" className="sg-action download" onClick={download}>
                  <Download className="w-4 h-4" /> Download PDF
                </button>
                <button type="button" className="sg-action clear" onClick={print}>
                  <Printer className="w-4 h-4" /> Print
                </button>
                <button type="button" className="sg-action clear" onClick={clearAll}>
                  <Eraser className="w-4 h-4" /> Clear
                </button>
              </div>

              {note ? <p className="sg-note">{note}</p> : null}
              {error ? <p className="sg-error">{error}</p> : null}
            </div>

            <ContactSheetDownloads record={sheetRecord} />
          </section>
        </main>
      </div>
    </PageShell>
  );
}