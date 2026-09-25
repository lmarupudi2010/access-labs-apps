import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { useToast } from "@/components/ui/use-toast";
import { Sparkles, Loader2 } from "lucide-react";

export default function GeneratePublishHtml({ book }) {
  const { toast } = useToast();
  const [generating, setGenerating] = useState(false);

  const handleGenerate = async () => {
    setGenerating(true);
    try {
      const res = await base44.functions.invoke("generateBookPublishHtml", { bookId: book.id });
      toast({
        title: "Read-along HTML generated",
        description: `${res.data.chunkCount} chunks · ${res.data.storyPageCount} story pages · ${res.data.publicationDate}`,
      });
    } catch (err) {
      toast({
        title: "Generation failed",
        description: err.message || "Could not generate HTML.",
        variant: "destructive",
      });
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div className="rounded-2xl border border-border bg-card p-5 soft-shadow">
      <h3 className="font-bold text-foreground flex items-center gap-2">
        <Sparkles className="w-5 h-5 text-primary" />
        Professional Read-Along HTML
      </h3>
      <p className="text-sm text-muted-foreground mt-1 mb-4">
        Generates print-quality reader HTML with themed backgrounds, double-line borders,
        circled page numbers (font 14), larger text (24px), alternating image/text spreads,
        copyright page, and back cover with barcode + www.accesslabsapps.com.
      </p>
      <button
        onClick={handleGenerate}
        disabled={generating}
        className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary text-primary-foreground font-semibold hover:bg-primary/90 transition-colors disabled:opacity-60"
      >
        {generating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
        {generating ? "Generating…" : "Generate Publish HTML"}
      </button>
    </div>
  );
}