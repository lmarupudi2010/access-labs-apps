import React, { useRef, useState } from "react";
import { Loader2, Upload } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/use-toast";

// Replaces one book's cover artwork: the new image is uploaded (stored
// publicly — anyone with the link can open it), written to the book record so
// cards, the book page and the social image all use it, copied into that book's
// hero-carousel entry, and the row is closed so it leaves the list.
export default function ReplaceCoverButton({ row, onReplaced }) {
  const inputRef = useRef(null);
  const [busy, setBusy] = useState(false);
  const { toast } = useToast();

  const upload = async (event) => {
    const file = event.target.files && event.target.files[0];
    event.target.value = "";
    if (!file) return;
    setBusy(true);
    try {
      const { file_url } = await base44.integrations.Core.UploadPublicFile({ file });

      await base44.entities.Book.update(row.bookId, { coverImageUrl: file_url });

      // The hero carousel stores its own copy of a book's cover, so it is
      // pointed at the new artwork too. Its Drive source stays as it was, so a
      // later hero refresh leaves this replacement alone.
      const settings = await base44.entities.SiteSetting.list("-created_date", 1);
      const setting = settings[0];
      const hero = Array.isArray(setting && setting.heroBookImages) ? setting.heroBookImages : [];
      const nextHero = hero.map((entry) =>
        entry.bookId === row.bookId ? { ...entry, imageUrl: file_url, refreshedAt: new Date().toISOString() } : entry
      );
      if (hero.some((entry) => entry.bookId === row.bookId)) {
        await base44.entities.SiteSetting.update(setting.id, { heroBookImages: nextHero });
      }

      await base44.entities.CoverToReplace.update(row.id, {
        resolvedAt: new Date().toISOString(),
        resolvedCoverUrl: file_url,
      });

      toast({ title: "Cover replaced", description: `${row.title} now shows the new cover.` });
      if (onReplaced) onReplaced(row.id);
    } catch (error) {
      toast({
        variant: "destructive",
        title: "That cover didn't upload",
        description: "Nothing was changed. Please try again.",
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <input ref={inputRef} type="file" accept="image/*" className="hidden" onChange={upload} />
      <Button size="sm" variant="outline" disabled={busy} onClick={() => inputRef.current && inputRef.current.click()}>
        {busy ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Upload className="w-4 h-4 mr-2" />}
        {busy ? "Uploading…" : "Upload new cover"}
      </Button>
    </>
  );
}