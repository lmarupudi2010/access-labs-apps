import { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { publicDownloadUrl } from "@/lib/downloadUrl";
import { publicFileUrl } from "@/lib/coverUrl";
import { lockedMessageFor } from "@/lib/downloadMessages";

// Client side of the download gate. The file fields of Printable,
// DigitalProduct and Book are hidden from client reads, so every full file is
// asked for here and handed over by the server only to a caller it allows
// (base44/shared/downloadAccess.js). Everyone else gets preview pictures and a
// sample PDF of the first pages.

export { lockedMessageFor };

const openable = (url) => publicDownloadUrl(publicFileUrl(String(url || "").trim()));

function failureBody(error) {
  const data = error?.response?.data || error?.data || {};
  const status = error?.status || error?.response?.status || 0;
  return { ...data, status };
}

// One answer shape for every kind:
//   { allowed: true, url, download_count? }
//   { allowed: false, reason, preview: { images }, sample? }
export async function requestDownload(kind, id, { sample = false } = {}) {
  try {
    // A printable download is counted, so it goes through its counter, which
    // applies the same rule before it counts anything.
    const res =
      kind === "printable" && !sample
        ? await base44.functions.invoke("recordPrintableDownload", { printableId: id })
        : await base44.functions.invoke("getProtectedDownload", { kind, id, sample });
    const data = res?.data || {};
    if (data.url) return { ...data, allowed: true, url: openable(data.url) };
    return { ...data, allowed: false, reason: data.reason || data.error || "unavailable" };
  } catch (error) {
    const data = failureBody(error);
    if (data.status === 429 || data.error === "rate_limited") return { allowed: false, reason: "rate_limited" };
    if (data.status === 404) return { allowed: false, reason: data.error || "not_found" };
    return { allowed: false, ...data, reason: data.reason || (data.status === 401 ? "auth_required" : data.error || "unavailable") };
  }
}

export function sampleBlobUrl(sample) {
  if (!sample?.pdfBase64 || typeof atob !== "function") return "";
  const binary = atob(sample.pdfBase64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return URL.createObjectURL(new Blob([bytes], { type: "application/pdf" }));
}

// The PDF an on-screen viewer may show: the whole file for a caller the server
// allows, otherwise a sample of its first pages.
export async function fileForViewing(kind, id) {
  const answer = await requestDownload(kind, id, { sample: true });
  if (answer.allowed) return { url: answer.url, isSample: false, reason: answer.reason, answer };
  return { url: sampleBlobUrl(answer.sample), isSample: true, reason: answer.reason, answer };
}

export function useFileForViewing(kind, id, enabled = true) {
  const [state, setState] = useState({ url: "", isSample: false, loading: Boolean(enabled && id), reason: "" });
  useEffect(() => {
    if (!enabled || !id) {
      setState({ url: "", isSample: false, loading: false, reason: "" });
      return undefined;
    }
    let alive = true;
    let blob = "";
    setState((current) => ({ ...current, loading: true }));
    fileForViewing(kind, id)
      .then((result) => {
        if (result.isSample) blob = result.url;
        if (alive) setState({ url: result.url, isSample: result.isSample, loading: false, reason: result.reason });
        else if (blob) URL.revokeObjectURL(blob);
      })
      .catch(() => alive && setState({ url: "", isSample: true, loading: false, reason: "unavailable" }));
    return () => {
      alive = false;
      if (blob) URL.revokeObjectURL(blob);
    };
  }, [kind, id, enabled]);
  return state;
}

// Which published records have a file, by id, read once per page load.
const availability = new Map();

export function downloadableIds(kind) {
  if (!availability.has(kind)) {
    availability.set(
      kind,
      base44.functions
        .invoke("getProtectedDownload", { action: "available", kind })
        .then((res) => new Set((res?.data?.ids || []).map(String)))
        .catch(() => {
          availability.delete(kind);
          return new Set();
        })
    );
  }
  return availability.get(kind);
}

export function useDownloadableIds(kind) {
  const [ids, setIds] = useState(null);
  useEffect(() => {
    let alive = true;
    downloadableIds(kind).then((set) => alive && setIds(set));
    return () => {
      alive = false;
    };
  }, [kind]);
  return ids;
}

const STORED_FIELD = { printable: "downloadUrl", digital: "downloadUrl", book: "completePdfUrl" };

// True when the record has a file to offer. An admin still reads the stored
// field; every other visitor relies on the server's list of ids.
export function recordHasFile(kind, record, ids) {
  if (!record) return false;
  if (String(record[STORED_FIELD[kind]] || "").trim()) return true;
  if (kind === "printable" && String(record.lockedDownloadUrl || record.privateFileRef || "").trim()) return true;
  if (kind === "digital" && String(record.file_uri || "").trim()) return true;
  return Boolean(ids && ids.has(String(record.id)));
}

// The read-along books whose files are free to everyone, and so the printables
// that belong to them. Used for labels only; the server decides the download.
let freeBooks = null;

export function freeBookIds() {
  if (!freeBooks) {
    freeBooks = base44.entities.Book.filter({ isFree: true, isPublished: true }, null, 20)
      .then((rows) => new Set((rows || []).map((row) => String(row.id))))
      .catch(() => {
        freeBooks = null;
        return new Set();
      });
  }
  return freeBooks;
}

export function useFreeBookIds() {
  const [ids, setIds] = useState(null);
  useEffect(() => {
    let alive = true;
    freeBookIds().then((set) => alive && setIds(set));
    return () => {
      alive = false;
    };
  }, []);
  return ids;
}
