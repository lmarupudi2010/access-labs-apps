import React from "react";
import { ShieldCheck, GraduationCap, Apple } from "lucide-react";
import { hasText } from "@/lib/homeUtils";

// Trust band for the Shop page: surfaces the brand's credibility signals —
// expert-developed stories, dietitian-approved nutrition, and the author's name.
// No ratings, review counts or other social proof are shown: the site hides
// those until genuine review data exists.
export default function ShopTrustBand({ setting }) {
  const author = String(setting?.authorName || "").trim();

  return (
    <div className="flex flex-wrap items-center gap-x-6 gap-y-3 text-sm text-foreground/80">
      <span className="inline-flex items-center gap-2 font-semibold">
        <GraduationCap className="w-4 h-4 text-primary" /> Expert-developed
      </span>
      <span className="inline-flex items-center gap-2 font-semibold">
        <Apple className="w-4 h-4 text-accent-foreground" /> Dietitian-approved nutrition
      </span>
      {hasText(author) && (
        <span className="inline-flex items-center gap-2 font-semibold">
          <ShieldCheck className="w-4 h-4 text-coral" /> By {author}
        </span>
      )}
    </div>
  );
}