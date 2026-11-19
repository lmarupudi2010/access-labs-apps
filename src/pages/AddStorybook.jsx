import React, { useEffect, useState, useCallback } from "react";
import { useNavigate, Link } from "react-router-dom";
import {
  ArrowLeft,
  Upload,
  FolderOpen,
  Loader2,
  FileText,
  Check,
  Wand2,
} from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useAuth } from "@/lib/AuthContext";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import { useToast } from "@/components/ui/use-toast";
import { VOICES, DEFAULT_VOICE } from "@/lib/voices";
import { extractStorybookPages, ocrPageText } from "@/lib/storybookExtract";
import PageShell from "@/components/layout/PageShell";
import PageLoader from "@/components/layout/PageLoader";

// Import flow for a narrated storybook.
//   - Admins: pick a PDF from the connected Google Drive, or upload one.
//     Admins can add to the shared catalog (visible to all readers).
//   - Parents: upload a PDF from their device; it saves to their private library.
// The client extracts pages (text + illustration images) with an AI OCR fallback
// for scanned pages, then hands the pages to importStorybook which saves the
// book + pages and generates end-of-book activities.

function titleFromFilename(name) {
  const base = (name || "")
    .replace(/\.pdf$/i, "")
    .replace(/[-_]+/g, " ")
    .trim();
  if (!base) return "Untitled Story";
  return base.replace(/\b\w/g, (c) => c.toUpperCase());
}

export default function AddStorybook() {
  const { setting, loading: settingLoading } = useSiteSetting();
  const { user } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const isAdmin = user?.role === "admin";

  const [step, setStep] = useState("pick"); // pick | extracting | review | saving
  const [driveFiles, setDriveFiles] = useState([]);
  const [driveLoading, setDriveLoading] = useState(false);
  const [driveNext, setDriveNext] = useState(null);
  const [pdfFile, setPdfFile] = useState(null);
  const [pages, setPages] = useState([]);
  const [progress, setProgress] = useState({ current: 0, total: 0, phase: "" });
  const [title, setTitle] = useState("");
  const [author, setAuthor] = useState("");
  const [ageRange, setAgeRange] = useState("");
  const [voice, setVoice] = useState(DEFAULT_VOICE);
  const [isCatalog, setIsCatalog] = useState(false);

  const loadDrive = useCallback(
    async (pageToken) => {
      setDriveLoading(true);
      try {
        const res = await base44.functions.invoke("listDrivePdfs", { pageToken });
        const d = res?.data || res;
        setDriveFiles(d.files || []);
        setDriveNext(d.nextPageToken || null);
      } catch (e) {
        toast({
          title: "Could not list Drive files",
          description: e.message,
          variant: "destructive",
        });
      } finally {
        setDriveLoading(false);
      }
    },
    [toast]
  );

  useEffect(() => {
    if (isAdmin) loadDrive(null);
  }, [isAdmin, loadDrive]);

  const runExtraction = async (file) => {
    setStep("extracting");
    setProgress({ current: 0, total: 0, phase: "Extracting pages" });
    try {
      const { pages: extracted } = await extractStorybookPages(file, (cur, tot, phase) =>
        setProgress({ current: cur, total: tot, phase })
      );
      const needsOcr = extracted.filter((p) => p.needsOcr);
      for (let i = 0; i < needsOcr.length; i++) {
        setProgress({
          current: i + 1,
          total: needsOcr.length,
          phase: "Reading pages with AI",
        });
        needsOcr[i].pageText = await ocrPageText(needsOcr[i].illustrationUrl);
      }
      setPages(extracted);
      setStep("review");
      toast({
        title: `${extracted.length} pages ready`,
        description: needsOcr.length ? `${needsOcr.length} pages read with AI` : undefined,
      });
    } catch (e) {
      toast({ title: "Extraction failed", description: e.message, variant: "destructive" });
      setStep("review");
    }
  };

  const onPickUpload = (file) => {
    setPdfFile(file);
    setTitle(titleFromFilename(file.name));
    setPages([]);
    setStep("review");
  };

  const onPickDrive = async (f) => {
    setStep("extracting");
    setProgress({ current: 0, total: 0, phase: "Downloading from Drive" });
    try {
      const res = await base44.functions.fetch("driveFetchFile", { fileId: f.id });
      let blob;
      if (res instanceof Blob) blob = res;
      else if (res && typeof res.blob === "function") blob = await res.blob();
      else blob = res;
      const file = new File([blob], f.name, { type: "application/pdf" });
      setPdfFile(file);
      setTitle(titleFromFilename(f.name));
      await runExtraction(file);
    } catch (e) {
      toast({ title: "Drive download failed", description: e.message, variant: "destructive" });
      setStep("pick");
    }
  };

  const save = async () => {
    if (!title.trim() || !pages.length) return;
    setStep("saving");
    try {
      const res = await base44.functions.invoke("importStorybook", {
        title: title.trim(),
        author,
        ageRange,
        voiceName: voice,
        isCatalog: isAdmin ? isCatalog : false,
        sourcePdfUrl: "",
        pages: pages.map((p) => ({
          pageNumber: p.pageNumber,
          pageText: p.pageText,
          illustrationUrl: p.illustrationUrl,
        })),
      });
      const d = res?.data || res;
      toast({
        title: "Storybook ready!",
        description: "Narration will generate as you read each page.",
      });
      navigate(`/storybooks/${d.id}`);
    } catch (e) {
      toast({ title: "Save failed", description: e.message, variant: "destructive" });
      setStep("review");
    }
  };

  const startOver = () => {
    setPages([]);
    setPdfFile(null);
    setStep("pick");
  };

  if (settingLoading) return <PageLoader />;

  return (
    <PageShell setting={setting}>
      <div className="container-pad mx-auto max-w-3xl py-10">
        <Link
          to="/storybooks"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted-foreground hover:text-foreground mb-4"
        >
          <ArrowLeft className="w-4 h-4" /> Back to storybooks
        </Link>
        <h1 className="text-3xl font-extrabold text-foreground mb-1">Add a storybook</h1>
        <p className="text-muted-foreground mb-8">
          Import a picture book PDF and we’ll narrate it page by page.
        </p>

        {step === "pick" && (
          <div className="space-y-6">
            <div className="rounded-2xl border-2 border-dashed border-border bg-card/50 p-8 text-center">
              <Upload className="w-10 h-10 text-muted-foreground/50 mx-auto mb-3" strokeWidth={1.5} />
              <h2 className="text-lg font-bold text-foreground">Choose a PDF from your device</h2>
              <p className="text-sm text-muted-foreground mt-1 mb-4">
                Pick a PDF file (up to 150 MB). We’ll extract each page and its text.
              </p>
              <label className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-primary text-primary-foreground font-semibold cursor-pointer hover:bg-primary/90 transition-colors">
                <FileText className="w-5 h-5" /> Pick a PDF
                <input
                  type="file"
                  accept="application/pdf,.pdf"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) onPickUpload(f);
                  }}
                />
              </label>
            </div>

            {isAdmin && (
              <div className="rounded-2xl border border-border bg-card p-6">
                <div className="flex items-center gap-2 mb-3">
                  <FolderOpen className="w-5 h-5 text-primary" />
                  <h2 className="text-lg font-bold text-foreground">Or pick from Google Drive</h2>
                </div>
                {driveLoading ? (
                  <div className="flex items-center gap-2 text-muted-foreground">
                    <Loader2 className="w-5 h-5 animate-spin" /> Loading your Drive…
                  </div>
                ) : driveFiles.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    No PDFs found in the connected Drive.
                  </p>
                ) : (
                  <>
                    <ul className="divide-y divide-border max-h-72 overflow-y-auto">
                      {driveFiles.map((f) => (
                        <li key={f.id} className="py-2.5 flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <p className="font-semibold truncate text-foreground">{f.name}</p>
                            <p className="text-xs text-muted-foreground">
                              {f.size ? `${Math.round((Number(f.size) / 1048576) * 10) / 10} MB` : ""}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => onPickDrive(f)}
                            className="text-sm font-semibold text-primary hover:underline whitespace-nowrap"
                          >
                            Pick
                          </button>
                        </li>
                      ))}
                    </ul>
                    {driveNext && (
                      <button
                        type="button"
                        onClick={() => loadDrive(driveNext)}
                        className="mt-3 text-sm font-semibold text-primary hover:underline"
                      >
                        Load more
                      </button>
                    )}
                  </>
                )}
              </div>
            )}
          </div>
        )}

        {step === "extracting" && (
          <div className="rounded-2xl border border-border bg-card p-10 text-center">
            <Loader2 className="w-10 h-10 text-primary animate-spin mx-auto mb-4" />
            <h2 className="text-xl font-bold text-foreground">
              {progress.phase || "Working…"}
            </h2>
            {progress.total > 0 && (
              <p className="text-muted-foreground mt-2 tabular-nums">
                {progress.current} / {progress.total}
              </p>
            )}
          </div>
        )}

        {step === "review" && (
          <div className="space-y-6">
            {pages.length === 0 ? (
              <div className="rounded-2xl border border-border bg-card p-6">
                <h2 className="font-bold text-foreground mb-3">Ready to extract</h2>
                <p className="text-sm text-muted-foreground mb-1">
                  Selected: <span className="font-semibold text-foreground">{pdfFile?.name}</span>
                </p>
                <p className="text-sm text-muted-foreground mb-4">
                  We’ll render each page to an image and read its text (with an AI
                  fallback for scanned pages). This may take a minute for large books.
                </p>
                <button
                  type="button"
                  onClick={() => pdfFile && runExtraction(pdfFile)}
                  disabled={!pdfFile}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-primary text-primary-foreground font-semibold hover:bg-primary/90 transition-colors disabled:opacity-50"
                >
                  <Wand2 className="w-5 h-5" /> Extract pages
                </button>
              </div>
            ) : (
              <>
                <div className="rounded-2xl border border-border bg-card p-5 space-y-4">
                  <div>
                    <label className="text-sm font-semibold text-muted-foreground">Title</label>
                    <input
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      className="mt-1 w-full rounded-lg bg-muted px-3 py-2 font-semibold text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-sm font-semibold text-muted-foreground">
                        Author (optional)
                      </label>
                      <input
                        value={author}
                        onChange={(e) => setAuthor(e.target.value)}
                        className="mt-1 w-full rounded-lg bg-muted px-3 py-2 text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                      />
                    </div>
                    <div>
                      <label className="text-sm font-semibold text-muted-foreground">
                        Age range (optional)
                      </label>
                      <input
                        value={ageRange}
                        onChange={(e) => setAgeRange(e.target.value)}
                        placeholder="e.g. 3-6"
                        className="mt-1 w-full rounded-lg bg-muted px-3 py-2 text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="text-sm font-semibold text-muted-foreground">
                      Narrator voice
                    </label>
                    <select
                      value={voice}
                      onChange={(e) => setVoice(e.target.value)}
                      className="mt-1 w-full rounded-lg bg-muted px-3 py-2 font-semibold text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                    >
                      {VOICES.map((v) => (
                        <option key={v.key} value={v.key}>
                          {v.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  {isAdmin && (
                    <label className="flex items-center gap-2 text-sm font-semibold text-foreground">
                      <input
                        type="checkbox"
                        checked={isCatalog}
                        onChange={(e) => setIsCatalog(e.target.checked)}
                        className="w-4 h-4 accent-primary"
                      />
                      Add to shared catalog (visible to all readers)
                    </label>
                  )}
                </div>

                <div>
                  <h3 className="font-bold text-foreground mb-2">
                    {pages.length} pages extracted
                  </h3>
                  <div className="grid grid-cols-3 md:grid-cols-5 gap-3 max-h-80 overflow-y-auto p-1">
                    {pages.slice(0, 12).map((p) => (
                      <div
                        key={p.pageNumber}
                        className="rounded-lg overflow-hidden border border-border bg-muted aspect-[3/4]"
                      >
                        {p.illustrationUrl ? (
                          <img
                            src={p.illustrationUrl}
                            alt={`Page ${p.pageNumber}`}
                            className="w-full h-full object-cover"
                          />
                        ) : null}
                      </div>
                    ))}
                  </div>
                  {pages.length > 12 && (
                    <p className="text-xs text-muted-foreground mt-2">
                      Showing first 12 of {pages.length} pages.
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={save}
                    disabled={!title.trim()}
                    className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-primary text-primary-foreground font-semibold hover:bg-primary/90 transition-colors disabled:opacity-50"
                  >
                    <Check className="w-5 h-5" /> Save storybook
                  </button>
                  <button
                    type="button"
                    onClick={startOver}
                    className="px-4 py-3 rounded-xl bg-muted text-foreground font-semibold hover:bg-muted/70 transition-colors"
                  >
                    Start over
                  </button>
                </div>
              </>
            )}
          </div>
        )}

        {step === "saving" && (
          <div className="rounded-2xl border border-border bg-card p-10 text-center">
            <Loader2 className="w-10 h-10 text-primary animate-spin mx-auto mb-4" />
            <h2 className="text-xl font-bold text-foreground">Saving your storybook…</h2>
            <p className="text-muted-foreground mt-2">
              Generating end-of-book activities with AI.
            </p>
          </div>
        )}
      </div>
    </PageShell>
  );
}