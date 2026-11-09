import React, { useEffect, useRef, useState } from "react";
import { Mic, Square, RotateCcw, Play, Pause, X, Loader2, Save } from "lucide-react";
import { uploadRecordingBlob, saveRecording } from "@/lib/userRecordings";
import { getActiveProfileId } from "@/lib/readerProfiles";
import { useToast } from "@/components/ui/use-toast";

// Per-page mic recording studio for the "Record your own voice" perk. Records
// each page via MediaRecorder, lets the user preview + re-record, then uploads
// the blobs to private storage and saves a UserBookRecording. Rendered as a
// modal overlay from the reader.
export default function RecordingStudio({ book, pages, onClose, onSaved }) {
  const { toast } = useToast();
  const [voiceLabel, setVoiceLabel] = useState("");
  const [title, setTitle] = useState("");
  const [tracks, setTracks] = useState({}); // pageNumber -> { blob, url, durationMs }
  const [recordingPage, setRecordingPage] = useState(null);
  const [elapsed, setElapsed] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [previewPage, setPreviewPage] = useState(null);
  const [previewPlaying, setPreviewPlaying] = useState(false);

  const mediaRecorderRef = useRef(null);
  const chunksRef = useRef([]);
  const streamRef = useRef(null);
  const timerRef = useRef(null);
  const elapsedRef = useRef(0);
  const audioRef = useRef(null);

  const cleanupStream = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  };
  useEffect(() => () => { cleanupStream(); }, []);

  const startRecording = async (pageNumber) => {
    setError("");
    cleanupStream();
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const mr = new MediaRecorder(stream);
      mediaRecorderRef.current = mr;
      chunksRef.current = [];
      mr.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) chunksRef.current.push(e.data);
      };
      mr.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: mr.mimeType || "audio/webm" });
        const url = URL.createObjectURL(blob);
        const durationMs = Math.round(elapsedRef.current * 1000);
        setTracks((prev) => {
          if (prev[pageNumber]?.url) URL.revokeObjectURL(prev[pageNumber].url);
          return { ...prev, [pageNumber]: { blob, url, durationMs } };
        });
        cleanupStream();
        setRecordingPage(null);
        setElapsed(0);
        elapsedRef.current = 0;
      };
      mr.start();
      setRecordingPage(pageNumber);
      setElapsed(0);
      elapsedRef.current = 0;
      timerRef.current = setInterval(() => {
        elapsedRef.current += 0.1;
        setElapsed(elapsedRef.current);
      }, 100);
    } catch {
      setError("Microphone access was blocked. Allow mic access and try again.");
      cleanupStream();
    }
  };

  const stopRecording = () => {
    const mr = mediaRecorderRef.current;
    if (mr && mr.state !== "inactive") mr.stop();
  };

  const reRecord = (pageNumber) => {
    setTracks((prev) => {
      if (prev[pageNumber]?.url) URL.revokeObjectURL(prev[pageNumber].url);
      const copy = { ...prev };
      delete copy[pageNumber];
      return copy;
    });
    startRecording(pageNumber);
  };

  const togglePreview = (pageNumber) => {
    const audio = audioRef.current;
    if (!audio) return;
    const t = tracks[pageNumber];
    if (!t) return;
    if (previewPage === pageNumber && previewPlaying) {
      audio.pause();
      setPreviewPlaying(false);
    } else {
      audio.src = t.url;
      audio.play().catch(() => {});
      setPreviewPage(pageNumber);
      setPreviewPlaying(true);
    }
  };

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    const onEnded = () => setPreviewPlaying(false);
    audio.addEventListener("ended", onEnded);
    return () => audio.removeEventListener("ended", onEnded);
  }, []);

  const recordedCount = Object.keys(tracks).length;

  const handleSave = async () => {
    if (!voiceLabel.trim()) {
      setError("Give your voice a label, e.g. “Mom” or “Grandpa”.");
      return;
    }
    if (recordedCount === 0) {
      setError("Record at least one page first.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const trackList = [];
      for (const p of pages) {
        const t = tracks[p.pageNumber];
        if (!t) continue;
        const file = new File([t.blob], `page-${p.pageNumber}.webm`, { type: t.blob.type || "audio/webm" });
        const fileUri = await uploadRecordingBlob(file);
        trackList.push({ pageNumber: p.pageNumber, fileUri, durationMs: t.durationMs });
      }
      const finalTitle = title.trim() || `${voiceLabel.trim()} — ${book?.title || "this book"}`;
      const rec = await saveRecording({
        bookId: book.id,
        title: finalTitle,
        voiceLabel: voiceLabel.trim(),
        tracks: trackList,
        profileId: getActiveProfileId() || null,
      });
      if (!rec) throw new Error("Could not save recording.");
      toast({ title: "Recording saved", description: "Your narration is ready in the voice picker." });
      onSaved(rec);
    } catch (e) {
      setError(e?.message || "Could not save recording.");
    } finally {
      setSaving(false);
    }
  };

  const fmt = (s) => {
    const m = Math.floor(s / 60);
    const sec = Math.floor(s % 60);
    return `${m}:${sec.toString().padStart(2, "0")}`;
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-foreground/40 backdrop-blur-sm p-4">
      <div className="w-full max-w-2xl max-h-[90vh] flex flex-col rounded-2xl bg-card text-card-foreground soft-shadow-lg overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-border">
          <div>
            <h2 className="text-lg font-extrabold">Record your narration</h2>
            <p className="text-sm text-muted-foreground">Read each page in your own voice. Saved privately to your library.</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close recorder"
            className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-muted text-foreground hover:bg-muted/70 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-5 py-4 grid sm:grid-cols-2 gap-3 border-b border-border">
          <div>
            <label className="block text-xs font-semibold text-muted-foreground mb-1">Voice label</label>
            <input
              value={voiceLabel}
              onChange={(e) => setVoiceLabel(e.target.value)}
              placeholder="e.g. Mom, Grandpa"
              className="w-full h-10 rounded-lg bg-muted px-3 text-sm font-semibold text-foreground border-0 focus:outline-none focus:ring-2 focus:ring-primary"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-muted-foreground mb-1">Title (optional)</label>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={`${voiceLabel || "Mom"} — ${book?.title || "this book"}`}
              className="w-full h-10 rounded-lg bg-muted px-3 text-sm font-semibold text-foreground border-0 focus:outline-none focus:ring-2 focus:ring-primary"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-3 space-y-2">
          {pages.length === 0 && (
            <p className="text-sm text-muted-foreground text-center py-6">No pages to record.</p>
          )}
          {pages.map((p) => {
            const t = tracks[p.pageNumber];
            const isRec = recordingPage === p.pageNumber;
            return (
              <div key={p.pageNumber} className="rounded-xl border border-border p-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-muted-foreground">Page {p.pageNumber}</p>
                    <p className="text-sm text-foreground/80 line-clamp-2">{p.text || "(no text)"}</p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {t && !isRec && (
                      <>
                        <span className="text-xs font-semibold text-muted-foreground tabular-nums">{fmt(t.durationMs / 1000)}</span>
                        <button
                          type="button"
                          onClick={() => togglePreview(p.pageNumber)}
                          aria-label={previewPage === p.pageNumber && previewPlaying ? "Pause preview" : "Play preview"}
                          className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-muted text-foreground hover:bg-muted/70 transition-colors"
                        >
                          {previewPage === p.pageNumber && previewPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                        </button>
                        <button
                          type="button"
                          onClick={() => reRecord(p.pageNumber)}
                          aria-label="Re-record this page"
                          className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-muted text-foreground hover:bg-muted/70 transition-colors"
                        >
                          <RotateCcw className="w-4 h-4" />
                        </button>
                      </>
                    )}
                    {isRec ? (
                      <button
                        type="button"
                        onClick={stopRecording}
                        className="inline-flex items-center gap-1.5 h-9 px-3 rounded-xl bg-destructive text-destructive-foreground font-semibold text-sm hover:bg-destructive/90 transition-colors"
                      >
                        <Square className="w-4 h-4" /> Stop {fmt(elapsed)}
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => startRecording(p.pageNumber)}
                        className="inline-flex items-center gap-1.5 h-9 px-3 rounded-xl bg-primary text-primary-foreground font-semibold text-sm hover:bg-primary/90 transition-colors"
                      >
                        <Mic className="w-4 h-4" /> {t ? "Re-record" : "Record"}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {error && (
          <div className="px-5 py-2 text-sm text-destructive font-semibold">{error}</div>
        )}
        <div className="px-5 py-4 border-t border-border flex items-center justify-between gap-3">
          <p className="text-xs text-muted-foreground">{recordedCount} of {pages.length} pages recorded</p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="h-10 px-4 rounded-xl bg-muted text-foreground font-semibold hover:bg-muted/70 transition-colors"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={saving || !voiceLabel.trim() || recordedCount === 0}
              className="inline-flex items-center gap-2 h-10 px-5 rounded-xl bg-primary text-primary-foreground font-semibold hover:bg-primary/90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              {saving ? "Saving…" : "Save recording"}
            </button>
          </div>
        </div>
        <audio ref={audioRef} className="hidden" />
      </div>
    </div>
  );
}