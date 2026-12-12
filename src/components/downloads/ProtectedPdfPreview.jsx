import React from "react";
import PdfPageBatch from "@/components/printables/PdfPageBatch";
import { useFileForViewing } from "@/lib/protectedDownloads";

// An on-screen look at a gated file: every page for a visitor the server allows
// to download it, the sample pages for everyone else.
export default function ProtectedPdfPreview({ kind, id, title }) {
  const { url, isSample, loading } = useFileForViewing(kind, id);
  if (loading) return <div className="h-40 animate-pulse rounded-xl bg-muted" aria-label="Loading preview" />;
  if (!url) return <p className="text-sm text-muted-foreground">Sample pages aren&rsquo;t ready for this file yet.</p>;
  return (
    <>
      {isSample && <p className="mb-2 text-sm text-muted-foreground">Sample pages</p>}
      <PdfPageBatch url={url} title={title} />
    </>
  );
}
