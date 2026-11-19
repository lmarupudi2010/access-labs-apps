import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Download, FileDown, Printer } from "lucide-react";
import AwardCertificate from "@/components/awards/AwardCertificate";
import AwardFormFields from "@/components/awards/AwardFormFields";
import AwardTemplatePicker from "@/components/awards/AwardTemplatePicker";
import PhotoUploadField from "@/components/awards/PhotoUploadField";
import { readArtworkFile, readPhotoFile } from "@/lib/awardPhoto";
import { buildAwardPdf, formatAwardDate, todayValue } from "@/lib/awardCertificate";

// A printable award for one coloring book. The photo and any uploaded artwork
// live in this component's state only: they are never uploaded, saved to an
// entity or kept after the visitor leaves or reloads the page.
export default function ColoringAwardMaker({ book }) {
  const [template, setTemplate] = useState("star");
  const [art, setArt] = useState(null);
  const [artError, setArtError] = useState("");
  const [name, setName] = useState("");
  const [giver, setGiver] = useState("");
  const [date, setDate] = useState(todayValue);
  const [photo, setPhoto] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  // The finished PDF, held in the page until the parent saves it.
  const [pdf, setPdf] = useState(null);

  const needsArt = template === "custom";
  const ready = Boolean(name.trim() && photo && (!needsArt || art));
  const award = {
    template,
    name: name.trim(),
    photoUrl: photo,
    artUrl: needsArt ? art : null,
    bookTitle: book.title,
    coverUrl: book.coverImageUrl,
    giver: giver.trim(),
    dateText: formatAwardDate(date),
  };

  // The print sheet sits outside the page so printing shows the award alone.
  // The body class is what the print stylesheet keys off, so printing any other
  // page of the site is untouched.
  useEffect(() => {
    if (!ready) return undefined;
    document.body.classList.add("award-printing-ready");
    return () => document.body.classList.remove("award-printing-ready");
  }, [ready]);

  const pick = async (file) => {
    setError("");
    if (!file) {
      setPhoto(null);
      return;
    }
    try {
      setPhoto(await readPhotoFile(file));
    } catch (e) {
      setPhoto(null);
      setError(e.message);
    }
  };

  const pickArt = async (file) => {
    setArtError("");
    if (!file) {
      setArt(null);
      return;
    }
    try {
      setArt(await readArtworkFile(file));
    } catch (e) {
      setArt(null);
      setArtError(e.message);
    }
  };

  // Editing the award clears the finished file, so what is downloaded is always
  // the award as it reads on screen.
  useEffect(() => {
    setPdf(null);
  }, [template, name, giver, date, photo, art]);

  useEffect(() => {
    if (!pdf?.url) return undefined;
    return () => URL.revokeObjectURL(pdf.url);
  }, [pdf]);

  const generate = async () => {
    setBusy(true);
    setError("");
    try {
      const { blob, fileName } = await buildAwardPdf(award);
      setPdf({ url: URL.createObjectURL(blob), fileName });
    } catch {
      setError("The award couldn’t be created. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section
      aria-labelledby="award-heading"
      className="mt-10 rounded-3xl border border-border bg-card p-5 md:p-8 soft-shadow"
    >
      <h2
        id="award-heading"
        className="font-display text-2xl md:text-3xl font-extrabold text-foreground text-balance"
      >
        Make an award for this book
      </h2>
      <p className="mt-2 text-muted-foreground">
        Add a photo of the child and their name, choose a design, then download or print a US
        Letter award to hand out.
      </p>

      <div className="mt-6 grid gap-8 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1fr)] lg:items-start">
        <div className="flex flex-col gap-5">
          <AwardTemplatePicker
            value={template}
            onChange={setTemplate}
            art={art}
            artError={artError}
            onArt={pickArt}
          />
          <PhotoUploadField photo={photo} name={name} error={error} onPick={pick} />
          <AwardFormFields
            name={name}
            giver={giver}
            date={date}
            onName={setName}
            onGiver={setGiver}
            onDate={setDate}
          />
        </div>

        <div>
          <AwardCertificate {...award} />
          <div className="mt-4 flex flex-wrap items-center gap-3">
            {pdf ? (
              <a
                href={pdf.url}
                download={pdf.fileName}
                className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-primary text-primary-foreground font-semibold hover:bg-primary/90 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
              >
                <Download className="w-5 h-5" /> Download PDF
              </a>
            ) : (
              <button
                type="button"
                onClick={generate}
                disabled={!ready || busy}
                className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-primary text-primary-foreground font-semibold hover:bg-primary/90 transition-colors disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
              >
                <FileDown className="w-5 h-5" />
                {busy ? "Creating your award…" : "Create award PDF"}
              </button>
            )}
            <button
              type="button"
              onClick={() => window.print()}
              disabled={!ready}
              className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-card border border-border text-foreground font-semibold hover:border-primary/40 transition-colors disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            >
              <Printer className="w-5 h-5" /> Print award
            </button>
          </div>
          {pdf ? (
            <p className="mt-2 text-sm text-muted-foreground">
              Your award is ready. Download the PDF to keep it, or print it now.
            </p>
          ) : !ready ? (
            <p className="mt-2 text-sm text-muted-foreground">
              {needsArt && !art
                ? "Add a photo, the child’s name and your image to make the award."
                : "Add a photo and the child’s name to make the award."}
            </p>
          ) : (
            <p className="mt-2 text-sm text-muted-foreground">
              Create the PDF, then save it to your device or print it.
            </p>
          )}
        </div>
      </div>

      {ready
        ? createPortal(
            <div className="award-print-root">
              <AwardCertificate variant="print" {...award} />
            </div>,
            document.body
          )
        : null}
    </section>
  );
}