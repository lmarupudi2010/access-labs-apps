import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/use-toast";
import { FileDown, Loader2 } from "lucide-react";
import { buildCoverChecklistPdf } from "@/lib/coverChecklistPdf";

// Downloads the compact checklist of every cover still to be replaced:
// reference cover, book number, title, printed name and the correct one.
export default function CoverChecklistPdfButton({ rows }) {
  const [busy, setBusy] = useState(false);
  const { toast } = useToast();

  const download = async () => {
    setBusy(true);
    try {
      const { count, pages } = await buildCoverChecklistPdf(rows);
      toast({
        title: "Checklist downloaded",
        description: `${count} ${count === 1 ? "cover" : "covers"} on ${pages} ${pages === 1 ? "page" : "pages"}.`,
      });
    } catch (error) {
      toast({
        variant: "destructive",
        title: "The checklist could not be built",
        description: "Please try again.",
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Button onClick={download} disabled={busy || !rows.length} variant="outline">
      {busy ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <FileDown className="w-4 h-4 mr-2" />}
      {busy ? "Building the PDF…" : "Download checklist PDF"}
    </Button>
  );
}