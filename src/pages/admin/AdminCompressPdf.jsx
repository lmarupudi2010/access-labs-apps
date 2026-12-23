import React, { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { compressPdf, fetchPdfBytes } from "@/lib/pdfCompress";

// Rebuilds one book's Complete PDF as a single, much smaller file and stores it
// privately, so a print-ready 78 MB file becomes a light download a reader can
// open. Open it as /admin/compress-pdf?folder=686.
const WIDTHS = [1200, 1600, 2000];
const QUALITIES = [
  { value: 0.65, label: "Smallest" },
  { value: 0.75, label: "Balanced" },
  { value: 0.85, label: "Sharper" },
];

const mb = (bytes) => `${(bytes / 1048576).toFixed(1)} MB`;

export default function AdminCompressPdf() {
  const [params] = useSearchParams();
  const [folder, setFolder] = useState(params.get("folder") || "");
  const [book, setBook] = useState(null);
  const [printable, setPrintable] = useState(null);
  const [source, setSource] = useState(null);
  const [width, setWidth] = useState(1600);
  const [quality, setQuality] = useState(0.75);
  const [busy, setBusy] = useState("");
  const [progress, setProgress] = useState(null);
  const [result, setResult] = useState(null);
  const [note, setNote] = useState("");
  const [error, setError] = useState("");

  const load = async (raw) => {
    setError("");
    setNote("");
    setResult(null);
    setBook(null);
    setPrintable(null);
    setSource(null);
    const number = String(raw || folder).trim().padStart(3, "0");
    if (!/^\d{3}$/.test(number)) {
      setError("Enter the book's three-digit folder number, for example 686.");
      return;
    }
    setBusy("load");
    try {
      const books = (await base44.entities.Book.filter({ folderNumber: number }, { limit: 5 })).items || [];
      const found = books[0];
      if (!found) {
        setError(`No book has folder number ${number}.`);
        return;
      }
      const printables =
        (await base44.entities.Printable.filter(
          { related_book: found.id, category: "Complete Books" },
          { limit: 5 }
        )).items || [];
      const row = printables[0] || null;
      const ref =
        row?.privateFileRef ||
        found.privateFiles?.completePdf ||
        row?.downloadUrl ||
        row?.lockedDownloadUrl ||
        found.completePdfUrl ||
        "";

      let url = "";
      if (/^https?:\/\//i.test(ref)) url = ref;
      else if (String(ref).startsWith("mp/private")) {
        const { signed_url } = await base44.integrations.Core.CreateFileSignedUrl({
          file_uri: ref,
          expires_in: 3600,
        });
        url = signed_url;
      }

      setBook(found);
      setPrintable(row);
      if (!url) {
        setError("This book has no PDF the browser can open. Its file is only in the old storage bucket.");
        return;
      }
      setSource({ url, ref });
    } catch (e) {
      setError(e.message || "The book could not be loaded.");
    } finally {
      setBusy("");
    }
  };

  useEffect(() => {
    const fromLink = params.get("folder");
    if (fromLink) load(fromLink);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const run = async () => {
    setError("");
    setNote("");
    setResult(null);
    setBusy("read");
    setProgress(null);
    try {
      const bytes = await fetchPdfBytes(source.url);
      const originalBytes = bytes.length;
      setBusy("compress");
      const { blob, pages } = await compressPdf(bytes, {
        width,
        quality,
        onProgress: (n, total) => setProgress({ n, total }),
      });
      setResult({ blob, pages, originalBytes, newBytes: blob.size });
      setBusy("");
    } catch (e) {
      setError(e.message || "The PDF could not be compressed.");
      setBusy("");
    }
  };

  const save = async () => {
    const saving = result;
    setBusy("save");
    setError("");
    setNote("");
    try {
      const file = new File([saving.blob], `${book.folderNumber || folder}-${book.slug}-complete.pdf`, {
        type: "application/pdf",
      });
      const { file_uri } = await base44.integrations.Core.UploadPrivateFile({ file });
      await base44.entities.Book.update(book.id, {
        privateFiles: { ...(book.privateFiles || {}), completePdf: file_uri },
        hasCompletePdf: true,
        completePdfUrl: "",
      });
      if (printable) {
        await base44.entities.Printable.update(printable.id, {
          privateFileRef: file_uri,
          downloadUrl: "",
          lockedDownloadUrl: "",
        });
      }
      setBook((b) => ({ ...b, privateFiles: { ...(b.privateFiles || {}), completePdf: file_uri } }));
      setSource((s) => ({ ...s, ref: file_uri }));
      setResult(null);
      setProgress(null);
      setNote(
        `Saved privately: ${mb(saving.newBytes)}, ${saving.pages} pages, down from ${mb(
          saving.originalBytes
        )}. The book now serves this file.`
      );
    } catch (e) {
      setError(e.message || "The file could not be saved.");
    } finally {
      setBusy("");
    }
  };

  const working = Boolean(busy);

  return (
    <div className="p-6 md:p-10 max-w-3xl">
      <h1 className="text-2xl font-extrabold text-foreground">Compress a book PDF</h1>
      <p className="text-sm text-muted-foreground mt-2">
        Rebuilds a book's Complete PDF as one lighter file, then stores it privately so the book
        serves it instead of the heavy print master.
      </p>

      <div className="mt-6 flex flex-wrap items-end gap-3">
        <div>
          <Label htmlFor="folder">Book folder number</Label>
          <Input
            id="folder"
            value={folder}
            onChange={(e) => setFolder(e.target.value)}
            placeholder="686"
            className="mt-1 w-32"
            disabled={working}
          />
        </div>
        <Button variant="outline" onClick={() => load()} disabled={working}>
          {busy === "load" ? "Loading…" : "Load book"}
        </Button>
      </div>

      {book && (
        <div className="mt-6 rounded-2xl border border-border bg-card p-5">
          <div className="font-bold text-foreground">{book.title}</div>
          <div className="text-xs text-muted-foreground mt-1">
            Folder {book.folderNumber} · {book.pageCount || "?"} pages · {book.catalogNumber || "no number"}
          </div>
          <div className="text-xs text-muted-foreground mt-2 break-all">
            Current file: {source?.ref?.startsWith("mp/private") ? "stored privately" : source?.ref || "none"}
          </div>
        </div>
      )}

      {book && source && (
        <div className="mt-5 space-y-4">
          <div>
            <Label>Page size</Label>
            <div className="mt-1 flex flex-wrap gap-2">
              {WIDTHS.map((value) => (
                <Button
                  key={value}
                  size="sm"
                  variant={width === value ? "default" : "outline"}
                  onClick={() => setWidth(value)}
                  disabled={working}
                >
                  {value}px
                </Button>
              ))}
            </div>
          </div>
          <div>
            <Label>Image quality</Label>
            <div className="mt-1 flex flex-wrap gap-2">
              {QUALITIES.map((option) => (
                <Button
                  key={option.value}
                  size="sm"
                  variant={quality === option.value ? "default" : "outline"}
                  onClick={() => setQuality(option.value)}
                  disabled={working}
                >
                  {option.label}
                </Button>
              ))}
            </div>
          </div>

          <Button onClick={run} disabled={working}>
            {busy === "read" ? "Reading the PDF…" : busy === "compress" ? "Compressing…" : "Compress"}
          </Button>

          {progress && busy === "compress" && (
            <p className="text-sm text-muted-foreground">
              Page {progress.n} of {progress.total}
            </p>
          )}

          {result && (
            <div className="rounded-2xl border border-border bg-card p-5">
              <div className="text-sm text-foreground font-semibold">
                {mb(result.originalBytes)} → {mb(result.newBytes)} · {result.pages} pages
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                One file, page size kept. Saving replaces the book's Complete PDF and its Complete
                Book download.
              </p>
              <Button className="mt-3" onClick={save} disabled={working}>
                {busy === "save" ? "Saving…" : "Save to the book"}
              </Button>
            </div>
          )}
        </div>
      )}

      {note && <p className="mt-4 text-sm text-primary font-semibold">{note}</p>}
      {error && <p className="mt-4 text-sm text-destructive font-semibold">{error}</p>}
    </div>
  );
}