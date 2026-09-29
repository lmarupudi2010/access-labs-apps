import React, { useState } from "react";
import { Facebook, Twitter, Linkedin, Link2, Check, Share2 } from "lucide-react";
import { hasText } from "@/lib/homeUtils";
import { readShortUrl } from "@/lib/readSlug";

export default function ShareButtons({ title, slug, className = "" }) {
  const [copied, setCopied] = useState(false);

  // Books share their permanent short QR link; everything else shares the page.
  const shortUrl = slug ? readShortUrl(slug) : "";
  const shareUrl = shortUrl || (typeof window !== "undefined" ? window.location.href : "");
  const shareText = hasText(title) ? `Check out "${title}"` : "Check this out";
  const encodedUrl = encodeURIComponent(shareUrl);
  const encodedText = encodeURIComponent(shareText);

  const links = [
    { label: "Facebook", icon: Facebook, color: "hover:bg-[#1877F2] hover:text-white", url: `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}` },
    { label: "X", icon: Twitter, color: "hover:bg-[#0f172a] hover:text-white", url: `https://twitter.com/intent/tweet?text=${encodedText}&url=${encodedUrl}` },
    { label: "LinkedIn", icon: Linkedin, color: "hover:bg-[#0A66C2] hover:text-white", url: `https://www.linkedin.com/sharing/share-offsite/?url=${encodedUrl}` },
    { label: "WhatsApp", icon: Share2, color: "hover:bg-[#25D366] hover:text-white", url: `https://wa.me/?text=${encodedText}%20${encodedUrl}` },
  ];

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {}
  };

  return (
    <div className={className}>
      <div className="flex items-center gap-2 mb-2">
        <span className="text-xs font-bold uppercase tracking-wide text-muted-foreground">Share</span>
        <span className="h-px flex-1 bg-border" />
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {links.map(({ label, icon: Icon, color, url }) => (
          <a
            key={label}
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Share on ${label}`}
            title={`Share on ${label}`}
            className={`w-10 h-10 rounded-xl bg-card border border-border text-muted-foreground flex items-center justify-center transition-colors ${color}`}
          >
            <Icon className="w-4 h-4" strokeWidth={2} />
          </a>
        ))}
        <button
          type="button"
          onClick={copyLink}
          aria-label="Copy link"
          title="Copy link"
          className={`w-10 h-10 rounded-xl border flex items-center justify-center transition-colors ${
            copied
              ? "bg-primary text-primary-foreground border-primary"
              : "bg-card border-border text-muted-foreground hover:bg-muted"
          }`}
        >
          {copied ? <Check className="w-4 h-4" /> : <Link2 className="w-4 h-4" />}
        </button>
      </div>
    </div>
  );
}